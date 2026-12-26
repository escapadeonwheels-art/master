import { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
  Share,
  Linking,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  MapPin,
  ArrowUpRight,
  BookOpenText,
  CalendarBlank,
  Clock,
  Compass,
  ShareNetwork,
  WhatsappLogo,
  PhoneCall,
  Heart,
} from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../../constants/colors';
import { typography } from '../../constants/typography';
import {
  BlogPost,
  fetchBlogBySlug,
  fetchUserFavorites,
  addFavorite,
  removeFavorite,
  getAuthToken,
  promptLoginForFavorites,
} from '../../mock/data';

type ActiveTab = 'story' | 'tours';

interface StorySectionCard {
  id: string;
  heading: string;
  nodes: any[];
}

const WHATSAPP_NUMBER = '918240630431';
const SUPPORT_PHONE = '+918240630431';
const PRODUCTION_WEB_ORIGIN = 'https://eow-app-1005820341677.us-central1.run.app';

const extractNodeText = (children: any[]): string => {
  if (!Array.isArray(children)) return '';
  return children.map((c) => c?.text || '').join('');
};

export default function BlogDetailsScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  // Guard against stringified "[object Object]" query params if opened from an old URL
  const rawRouteBlog = route?.params?.blog;
  const routeBlog: BlogPost | undefined =
    rawRouteBlog && typeof rawRouteBlog === 'object' ? rawRouteBlog : undefined;
  const routeSlug: string | undefined = route?.params?.slug;

  const [activeTab, setActiveTab] = useState<ActiveTab>('story');
  const [blog, setBlog] = useState<BlogPost | null>(routeBlog || null);
  const [isLoading, setIsLoading] = useState(!routeBlog);

  const [favoriteId, setFavoriteId] = useState<string | null>(null);
  const [isTogglingFavorite, setIsTogglingFavorite] = useState<boolean>(false);

  // Strip serialized `blog` object from navigation params so web URLs never show `?blog=%5Bobject%20Object%5D`
  useEffect(() => {
    if (route?.params?.blog !== undefined && navigation?.setParams) {
      navigation.setParams({ blog: undefined });
    }
  }, [route?.params?.blog, navigation]);

  useEffect(() => {
    let active = true;
    if (!routeBlog && routeSlug) {
      setIsLoading(true);
      fetchBlogBySlug(routeSlug).then((fetched) => {
        if (active) {
          setBlog(fetched);
          setIsLoading(false);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [routeBlog, routeSlug]);

  // Check whether this blog is already bookmarked by the logged-in user
  useEffect(() => {
    let active = true;
    async function checkIfFavorited() {
      if (!blog?.id) return;
      try {
        const favs = await fetchUserFavorites();
        if (!active) return;
        const match = favs.find((f) => f.blogId === String(blog.id));
        setFavoriteId(match ? match.id : null);
      } catch (err) {
        console.error('Failed checking blog favorite status:', err);
      }
    }
    checkIfFavorited();
    return () => {
      active = false;
    };
  }, [blog?.id]);

  // Toggle favorite status with guest login prompt and optimistic update
  const handleToggleFavorite = async () => {
    if (!blog?.id || isTogglingFavorite) return;

    const token = await getAuthToken();
    if (!token) {
      promptLoginForFavorites(() => {
        const parentNav = navigation?.getParent?.();
        if (parentNav) {
          parentNav.navigate('Profile');
        } else {
          navigation?.navigate('Profile');
        }
      });
      return;
    }

    setIsTogglingFavorite(true);
    const prevFavId = favoriteId;

    if (prevFavId && prevFavId !== 'pending') {
      setFavoriteId(null); // Optimistic remove
      const ok = await removeFavorite(prevFavId);
      if (!ok) {
        setFavoriteId(prevFavId);
      }
    } else {
      setFavoriteId('pending'); // Optimistic add
      const created = await addFavorite({ blogId: String(blog.id) });
      setFavoriteId(created ? created.id : null);
    }

    setIsTogglingFavorite(false);
  };

  const estimatedReadTime = useMemo(() => {
    if (!blog?.content || !Array.isArray(blog.content)) return '3 min read';
    let wordCount = 0;
    for (const node of blog.content) {
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          if (typeof child.text === 'string') {
            wordCount += child.text.trim().split(/\s+/).filter(Boolean).length;
          } else if (Array.isArray(child.children)) {
            for (const sub of child.children) {
              if (typeof sub.text === 'string') {
                wordCount += sub.text.trim().split(/\s+/).filter(Boolean).length;
              }
            }
          }
        }
      }
    }
    const mins = Math.max(1, Math.round(wordCount / 200));
    return `${mins} min read`;
  }, [blog?.content]);

  const formattedPublishedDate = useMemo(() => {
    if (!blog?.publishedAt) return '';
    try {
      return new Date(blog.publishedAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  }, [blog?.publishedAt]);

  // Split blog content into distinct editorial cards using H1-H6 headings OR standalone bold lines
  const storySections = useMemo<StorySectionCard[]>(() => {
    if (!Array.isArray(blog?.content) || blog.content.length === 0) return [];

    const sections: StorySectionCard[] = [];
    let current: StorySectionCard = {
      id: 'story-intro',
      heading: '',
      nodes: [],
    };

    blog.content.forEach((node: any, index: number) => {
      if (node.type === 'heading') {
        const headingText = extractNodeText(node.children).trim();
        if (!headingText) return;

        if (current.heading || current.nodes.length > 0) {
          sections.push(current);
        }
        current = {
          id: `sec-h-${index}`,
          heading: headingText,
          nodes: [],
        };
        return;
      }

      if (node.type === 'paragraph' && Array.isArray(node.children)) {
        const nonEmptyChildren = node.children.filter(
          (c: any) => typeof c?.text === 'string' && c.text.trim().length > 0
        );
        const fullText = extractNodeText(nonEmptyChildren).trim();
        if (!fullText) return;

        const isBulletLine = /^[-–•]\s+/.test(fullText);
        const allTextIsBold =
          nonEmptyChildren.length > 0 &&
          nonEmptyChildren.every((c: any) => Boolean(c.bold));

        if (!isBulletLine && allTextIsBold && fullText.length <= 140) {
          if (current.heading || current.nodes.length > 0) {
            sections.push(current);
          }
          current = {
            id: `sec-b-${index}`,
            heading: fullText.replace(/[:]+$/, '').trim(),
            nodes: [],
          };
          return;
        }
      }

      const hasBodyContent =
        node.type === 'list'
          ? Array.isArray(node.children) && node.children.length > 0
          : extractNodeText(node.children).trim().length > 0;

      if (hasBodyContent) {
        current.nodes.push(node);
      }
    });

    if (current.heading || current.nodes.length > 0) {
      sections.push(current);
    }

    return sections;
  }, [blog?.content]);

  // Deep-link safe Back Navigation (returns to BlogsList if opened from a cold link)
  const handleBackNavigation = () => {
    const state = navigation?.getState?.();
    const hasPreviousRouteInStack =
      typeof state?.index === 'number' && state.index > 0;

    if (hasPreviousRouteInStack && navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    if (state?.routeNames?.includes('BlogsList')) {
      navigation.reset({
        index: 0,
        routes: [{ name: 'BlogsList' }],
      });
      return;
    }

    const parentNav = navigation?.getParent?.();
    if (parentNav) {
      parentNav.navigate('Blogs', { screen: 'BlogsList' });
      return;
    }

    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    }
  };

  // Always build clean canonical /blogs/<slug> URL matching /explore/<slug>
  const handleShareBlog = async () => {
    const slugPart = String(blog?.slug || routeSlug || '').trim();
    const origin =
      Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : PRODUCTION_WEB_ORIGIN;

    const shareUrl = slugPart ? `${origin}/blogs/${encodeURIComponent(slugPart)}` : origin;
    const titleText = blog?.title || 'Escapade on Wheels Travel Story';
    const message = `Read "${titleText}" on Escapade on Wheels!\n${shareUrl}`;

    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: titleText,
          text: message,
          url: shareUrl,
        });
        return;
      }

      await Share.share({
        title: titleText,
        message,
        url: shareUrl,
      });
    } catch (error: any) {
      if (
        Platform.OS === 'web' &&
        typeof navigator !== 'undefined' &&
        navigator.clipboard
      ) {
        await navigator.clipboard.writeText(shareUrl);
        window.alert('Blog link copied to clipboard!');
      } else if (error?.name !== 'AbortError') {
        console.warn('Share failed:', error);
      }
    }
  };

  const handleWhatsAppEnquiry = async () => {
    const titleText = blog?.title || 'your travel guide';
    const text = `Hi Escapade on Wheels! I just read "${titleText}" and would love to plan a similar trip. Please share available tour packages and dates.`;
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

    try {
      const supported = await Linking.canOpenURL(waUrl);
      if (supported || Platform.OS === 'web') {
        await Linking.openURL(waUrl);
      } else {
        Alert.alert('WhatsApp Unavailable', `Please reach us at +${WHATSAPP_NUMBER}`);
      }
    } catch (err) {
      console.error('Failed opening WhatsApp:', err);
    }
  };

  const handleCallEnquiry = async () => {
    try {
      await Linking.openURL(`tel:${SUPPORT_PHONE}`);
    } catch (err) {
      console.error('Failed opening dialer:', err);
    }
  };

  const renderInlineText = (children: any[]) =>
    children?.map((child, idx) => (
      <Text
        key={idx}
        style={[
          child.bold && { fontWeight: '700' as const, color: '#0F172A' },
          child.italic && { fontStyle: 'italic' as const },
          child.underline && { textDecorationLine: 'underline' as const },
        ]}
      >
        {child.text}
      </Text>
    ));

  const renderSectionNodes = (nodes: any[]) => {
    if (!Array.isArray(nodes) || nodes.length === 0) return null;

    return nodes.map((node, index) => {
      if (node.type === 'paragraph') {
        const plainText = extractNodeText(node.children).trim();
        if (!plainText) return null;

        if (/^[-–•]\s+/.test(plainText)) {
          const cleanedChildren = node.children.map((c: any, idx: number) =>
            idx === 0 && typeof c.text === 'string'
              ? { ...c, text: c.text.replace(/^[-–•]\s+/, '') }
              : c
          );
          return (
            <View key={index} style={styles.tipCalloutRow}>
              <View style={styles.tipDot} />
              <Text style={styles.tipCalloutText}>{renderInlineText(cleanedChildren)}</Text>
            </View>
          );
        }

        return (
          <Text key={index} style={styles.paragraph}>
            {renderInlineText(node.children)}
          </Text>
        );
      }

      if (node.type === 'list') {
        return (
          <View key={index} style={styles.listCalloutBox}>
            {node.children?.map((listItem: any, itemIdx: number) => (
              <View key={itemIdx} style={styles.listItemRow}>
                {node.format === 'ordered' ? (
                  <Text style={styles.orderedNumber}>{itemIdx + 1}.</Text>
                ) : (
                  <View style={styles.tipDot} />
                )}
                <Text style={styles.tipCalloutText}>{renderInlineText(listItem.children)}</Text>
              </View>
            ))}
          </View>
        );
      }

      return null;
    });
  };

  const handleOpenTour = (tour: any) => {
    if (!navigation) return;
    const params = { slug: tour.slug };
    const state = navigation.getState?.();
    if (state?.routeNames?.includes('BookingDetails')) {
      navigation.navigate('BookingDetails', params);
      return;
    }
    const parentNav = navigation.getParent?.();
    if (parentNav) {
      parentNav.navigate('Explore', {
        screen: 'BookingDetails',
        params,
      });
      return;
    }
    navigation.navigate('BookingDetails', params);
  };

  const isFavorited = Boolean(favoriteId);
  const relatedTours = blog?.relatedArticles || [];
  let numberedSectionCounter = 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerInner}>
          <TouchableOpacity style={styles.iconCircleButton} onPress={handleBackNavigation}>
            <ArrowLeft size={20} color={colors.dark} weight="bold" />
          </TouchableOpacity>

          <Text style={styles.headerTitle} numberOfLines={1}>
            Travel Blog
          </Text>

          <View style={styles.headerRightActions}>
            <TouchableOpacity
              style={styles.iconCircleButton}
              onPress={handleToggleFavorite}
              accessibilityLabel={isFavorited ? 'Remove from Favorites' : 'Add to Favorites'}
            >
              <Heart
                size={20}
                color={isFavorited ? '#EF4444' : colors.dark}
                weight={isFavorited ? 'fill' : 'bold'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconCircleButton}
              onPress={handleShareBlog}
              accessibilityLabel="Share Travel Story"
            >
              <ShareNetwork size={20} color={colors.dark} weight="bold" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {!isLoading && blog && (
        <View style={styles.tickerRow}>
          <View style={styles.tickerInner}>
            <Text style={styles.tickerLabel}>TRAVEL JOURNAL:</Text>
            <View style={styles.yellowStickerBadge}>
              <Text style={styles.stickerText}>
                {estimatedReadTime}
                {formattedPublishedDate ? (
                  <Text style={styles.stickerLabelText}> • Published {formattedPublishedDate}</Text>
                ) : null}
              </Text>
            </View>
          </View>
        </View>
      )}

      {isLoading ? (
        <View style={styles.scrollContainer}>
          <View style={styles.maxWidthContainer}>
            <View style={styles.loaderCard}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading travel story...</Text>
            </View>
          </View>
        </View>
      ) : !blog ? (
        <View style={styles.scrollContainer}>
          <View style={styles.maxWidthContainer}>
            <View style={styles.loaderCard}>
              <Text style={styles.loadingText}>Blog post not found.</Text>
            </View>
          </View>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContainer,
            { paddingBottom: insets.bottom + 104 },
          ]}
        >
          <View style={styles.maxWidthContainer}>
            <View style={styles.heroCard}>
              {!!blog.image && (
                <View style={[styles.imageContainer, isDesktop && styles.imageContainerDesktop]}>
                  <Image
                    source={{ uri: blog.image }}
                    style={styles.image}
                    resizeMode="cover"
                  />
                  {!isDesktop && (
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.45)']}
                      style={styles.gradient}
                    />
                  )}
                </View>
              )}

              <View style={styles.titleSection}>
                <View style={styles.storyBadge}>
                  <BookOpenText size={14} color={colors.primary} weight="bold" />
                  <Text style={styles.storyBadgeText}>TRAVEL STORY & GUIDE</Text>
                </View>

                <Text style={[styles.title, isDesktop && styles.titleDesktop]}>
                  {blog.title}
                </Text>

                {!!blog.summary && (
                  <Text style={styles.heroSubtitle}>{blog.summary}</Text>
                )}

                <View style={styles.metaPillsRow}>
                  {!!formattedPublishedDate && (
                    <View style={styles.metaPill}>
                      <CalendarBlank size={15} color={colors.primary} weight="bold" />
                      <Text style={styles.metaPillText}>{formattedPublishedDate}</Text>
                    </View>
                  )}
                  <View style={styles.metaPill}>
                    <Clock size={15} color={colors.primary} weight="bold" />
                    <Text style={styles.metaPillText}>{estimatedReadTime}</Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.tabBar}>
              <TouchableOpacity
                style={[styles.tabButton, activeTab === 'story' && styles.tabButtonActive]}
                onPress={() => setActiveTab('story')}
                activeOpacity={0.8}
              >
                <BookOpenText
                  size={17}
                  color={activeTab === 'story' ? colors.primary : '#64748B'}
                  weight={activeTab === 'story' ? 'fill' : 'bold'}
                />
                <Text
                  style={[styles.tabLabel, activeTab === 'story' && styles.tabLabelActive]}
                >
                  Full Story
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabButton, activeTab === 'tours' && styles.tabButtonActive]}
                onPress={() => setActiveTab('tours')}
                activeOpacity={0.8}
              >
                <Compass
                  size={17}
                  color={activeTab === 'tours' ? colors.primary : '#64748B'}
                  weight={activeTab === 'tours' ? 'fill' : 'bold'}
                />
                <Text
                  style={[styles.tabLabel, activeTab === 'tours' && styles.tabLabelActive]}
                >
                  Featured Tours{relatedTours.length > 0 ? ` (${relatedTours.length})` : ''}
                </Text>
              </TouchableOpacity>
            </View>

            {activeTab === 'story' && (
              <View style={styles.tabContentWrapper}>
                {storySections.map((section) => {
                  if (section.heading) {
                    numberedSectionCounter += 1;
                  }
                  const badgeNumber = numberedSectionCounter;

                  return (
                    <View
                      key={section.id}
                      style={[
                        styles.editorialCard,
                        !section.heading && styles.introEditorialCard,
                      ]}
                    >
                      {!!section.heading && (
                        <View style={styles.sectionCardHeader}>
                          <View style={styles.sectionNumberPill}>
                            <Text style={styles.sectionNumberText}>
                              {String(badgeNumber).padStart(2, '0')}
                            </Text>
                          </View>
                          <Text style={styles.sectionHeading}>{section.heading}</Text>
                        </View>
                      )}

                      {renderSectionNodes(section.nodes)}
                    </View>
                  );
                })}

                {relatedTours.length > 0 && (
                  <View style={styles.editorialCard}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.headingAccentBar} />
                      <Text style={styles.sectionHeading}>Featured Tours in This Story</Text>
                    </View>

                    <View style={[styles.toursGrid, isDesktop && styles.toursGridDesktop]}>
                      {relatedTours.map((tour) => (
                        <TouchableOpacity
                          key={tour.id}
                          style={[styles.tourCard, isDesktop && styles.tourCardDesktop]}
                          onPress={() => handleOpenTour(tour)}
                          activeOpacity={0.85}
                        >
                          <View style={styles.tourInfo}>
                            <Text style={styles.tourTitle} numberOfLines={2}>
                              {tour.title}
                            </Text>

                            {!!tour.location && (
                              <View style={styles.tourLocationPill}>
                                <MapPin size={13} color={colors.primary} weight="bold" />
                                <Text style={styles.tourLocation}>{tour.location}</Text>
                              </View>
                            )}
                          </View>

                          <View style={styles.tourFooterRow}>
                            {!!tour.price ? (
                              <View style={styles.priceBadge}>
                                <Text style={styles.tourPrice}>{tour.price}</Text>
                              </View>
                            ) : (
                              <View />
                            )}

                            <View style={styles.viewTourPill}>
                              <Text style={styles.viewTourText}>View Tour</Text>
                              <ArrowUpRight size={15} color={colors.primary} weight="bold" />
                            </View>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}

            {activeTab === 'tours' && (
              <View style={styles.tabContentWrapper}>
                <View style={styles.editorialCard}>
                  <View style={styles.sectionHeaderRow}>
                    <View style={styles.headingAccentBar} />
                    <Text style={styles.sectionHeading}>Expeditions Mentioned in This Guide</Text>
                  </View>

                  {relatedTours.length > 0 ? (
                    <View style={[styles.toursGrid, isDesktop && styles.toursGridDesktop]}>
                      {relatedTours.map((tour) => (
                        <TouchableOpacity
                          key={tour.id}
                          style={[styles.tourCard, isDesktop && styles.tourCardDesktop]}
                          onPress={() => handleOpenTour(tour)}
                          activeOpacity={0.85}
                        >
                          <View style={styles.tourInfo}>
                            <Text style={styles.tourTitle} numberOfLines={2}>
                              {tour.title}
                            </Text>

                            {!!tour.location && (
                              <View style={styles.tourLocationPill}>
                                <MapPin size={13} color={colors.primary} weight="bold" />
                                <Text style={styles.tourLocation}>{tour.location}</Text>
                              </View>
                            )}
                          </View>

                          <View style={styles.tourFooterRow}>
                            {!!tour.price ? (
                              <View style={styles.priceBadge}>
                                <Text style={styles.tourPrice}>{tour.price}</Text>
                              </View>
                            ) : (
                              <View />
                            )}

                            <View style={styles.viewTourPill}>
                              <Text style={styles.viewTourText}>View Tour</Text>
                              <ArrowUpRight size={15} color={colors.primary} weight="bold" />
                            </View>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.emptyStateText}>
                      No specific tour packages are linked to this story yet. Tap Explore below to
                      browse all upcoming road trips!
                    </Text>
                  )}
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <View style={[styles.stickyCtaBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.stickyCtaInner}>
          <View style={styles.ctaPriceCol}>
            <Text style={styles.ctaPriceLabel}>INSPIRED BY THIS STORY?</Text>
            <View style={styles.ctaPriceValueRow}>
              <Text style={styles.ctaPriceValue}>Plan Your Road Trip</Text>
            </View>
          </View>

          <View style={styles.ctaButtonsRow}>
            <TouchableOpacity
              style={styles.callCtaButton}
              onPress={handleCallEnquiry}
              activeOpacity={0.85}
              accessibilityLabel="Call to Enquire"
            >
              <PhoneCall size={20} color={colors.dark} weight="bold" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.whatsappCtaButton}
              onPress={handleWhatsAppEnquiry}
              activeOpacity={0.88}
            >
              <WhatsappLogo size={20} color="#FFFFFF" weight="fill" />
              <Text style={styles.whatsappCtaText}>Plan This Trip</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const cardShadow = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  android: { elevation: 3 },
  web: { boxShadow: '0px 4px 16px rgba(15, 23, 42, 0.06)' },
});

const stickyBarShadow = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  android: { elevation: 10 },
  web: { boxShadow: '0px -4px 20px rgba(15, 23, 42, 0.08)' },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    alignItems: 'center',
  },
  headerInner: {
    width: '100%',
    maxWidth: 980,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: typography.bold,
    color: colors.dark,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },

  tickerRow: {
    backgroundColor: '#FAFFA0',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    alignItems: 'center',
  },
  tickerInner: {
    width: '100%',
    maxWidth: 980,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  tickerLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.dark,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  yellowStickerBadge: {
    backgroundColor: '#FFEB3B',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  stickerText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  stickerLabelText: {
    fontSize: 12,
    fontWeight: '400',
    color: '#424242',
  },

  content: { flex: 1 },
  scrollContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    alignItems: 'center',
  },
  maxWidthContainer: {
    width: '100%',
    maxWidth: 980,
  },

  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    ...cardShadow,
  },
  imageContainer: {
    width: '100%',
    height: 230,
    position: 'relative',
    backgroundColor: '#F1F5F9',
  },
  imageContainerDesktop: {
    height: 400,
  },
  image: { width: '100%', height: '100%' },
  gradient: { ...StyleSheet.absoluteFillObject },
  titleSection: {
    padding: 18,
  },
  storyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
    marginBottom: 10,
  },
  storyBadgeText: {
    fontSize: 11,
    fontFamily: typography.bold,
    color: colors.primary,
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 22,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginBottom: 8,
  },
  titleDesktop: {
    fontSize: 28,
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#64748B',
    marginBottom: 12,
    fontFamily: typography.regular,
  },
  metaPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  metaPillText: {
    fontSize: 13,
    fontFamily: typography.medium,
    color: '#334155',
  },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 11,
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    ...cardShadow,
  },
  tabLabel: {
    fontSize: 13.5,
    fontFamily: typography.medium,
    color: '#64748B',
  },
  tabLabelActive: {
    fontFamily: typography.bold,
    color: colors.primary,
  },

  tabContentWrapper: {
    gap: 16,
  },
  editorialCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  introEditorialCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  sectionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sectionNumberPill: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1.5,
    borderColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionNumberText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
    gap: 10,
  },
  headingAccentBar: {
    width: 4,
    height: 20,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  sectionHeading: {
    fontSize: 18,
    fontFamily: typography.bold,
    color: '#0F172A',
    flex: 1,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 24,
    color: '#334155',
    marginBottom: 12,
    fontFamily: typography.regular,
  },
  listCalloutBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  listItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  tipCalloutRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  tipDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.primary,
    marginTop: 8,
  },
  orderedNumber: {
    fontSize: 14.5,
    fontFamily: typography.bold,
    color: colors.primary,
  },
  tipCalloutText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: '#1E293B',
    flex: 1,
  },

  toursGrid: {
    gap: 12,
  },
  toursGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tourCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'space-between',
    width: '100%',
  },
  tourCardDesktop: {
    width: '48.8%',
  },
  tourInfo: {
    marginBottom: 12,
  },
  tourTitle: {
    fontSize: 16,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginBottom: 8,
  },
  tourLocationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
  },
  tourLocation: {
    fontSize: 12.5,
    fontFamily: typography.medium,
    color: '#475569',
  },
  tourFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  priceBadge: {
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tourPrice: {
    fontSize: 13.5,
    fontFamily: typography.bold,
    color: colors.primary,
  },
  viewTourPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewTourText: {
    fontSize: 13.5,
    fontFamily: typography.bold,
    color: colors.primary,
  },

  loaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#64748B',
  },
  emptyStateText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: '#64748B',
  },

  stickyCtaBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    ...stickyBarShadow,
  },
  stickyCtaInner: {
    width: '100%',
    maxWidth: 980,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  ctaPriceCol: {
    flex: 1,
  },
  ctaPriceLabel: {
    fontSize: 10.5,
    fontFamily: typography.bold,
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  ctaPriceValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
  },
  ctaPriceValue: {
    fontSize: 18,
    fontFamily: typography.bold,
    color: '#0F172A',
  },
  ctaButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  callCtaButton: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  whatsappCtaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A34A',
    paddingHorizontal: 20,
    height: 46,
    borderRadius: 14,
    gap: 8,
  },
  whatsappCtaText: {
    fontSize: 15,
    fontFamily: typography.bold,
    color: '#FFFFFF',
  },
});
