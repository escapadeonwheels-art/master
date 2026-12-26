import { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
  Share,
  Linking,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  MapPin,
  ArrowLeft,
  Clock,
  Compass,
  ListChecks,
  BookOpenText,
  CheckCircle,
  XCircle,
  CalendarBlank,
  ArrowUpRight,
  Star,
  ShareNetwork,
  WhatsappLogo,
  PhoneCall,
  Heart,
} from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../../constants/colors';
import { typography } from '../../constants/typography';
import {
  fetchArticleContent,
  StrapiRichTextContentNode,
  fetchArticles,
  fetchBlogs,
  BlogPost,
  fetchUserFavorites,
  addFavorite,
  removeFavorite,
  getAuthToken,
  promptLoginForFavorites,
} from '../../mock/data';

interface BookingDetailsScreenProps {
  route?: any;
  navigation?: any;
}

type ActiveTab = 'overview' | 'itinerary' | 'stories';

interface ContentSection {
  id: string;
  heading: string;
  blocks: StrapiRichTextContentNode[];
}

interface ItineraryCardItem {
  id: string;
  dayBadge: string;
  title: string;
  blocks: StrapiRichTextContentNode[];
}

const WHATSAPP_NUMBER = '918240630431';
const SUPPORT_PHONE = '+918240630431';
const PRODUCTION_WEB_ORIGIN = 'https://eow-app-1005820341677.us-central1.run.app';

const extractText = (children: any[]): string => {
  if (!Array.isArray(children)) return '';
  return children.map((c) => c?.text || '').join('');
};

export default function BookingDetailsScreen({ route, navigation }: BookingDetailsScreenProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [articleContent, setArticleContent] = useState<StrapiRichTextContentNode[]>([]);
  const [isContentLoading, setIsContentLoading] = useState<boolean>(true);
  const [linkedBlogs, setLinkedBlogs] = useState<BlogPost[]>([]);
  const [isBlogsLoading, setIsBlogsLoading] = useState<boolean>(false);

  const [favoriteId, setFavoriteId] = useState<string | null>(null);
  const [isTogglingFavorite, setIsTogglingFavorite] = useState<boolean>(false);

  const routeService = route?.params?.service;
  const routeSlug = route?.params?.slug;

  const [service, setService] = useState<any>(
    routeService || {
      id: '',
      title: 'Loading...',
      location: 'Loading...',
      price: 0,
      rating: 0,
      reviews: 0,
      image: '',
      host: 'Default',
      type: 'travel',
      content: [],
      blogs: [],
    }
  );

  // Resolve tour from deep-link slug if full object wasn't passed
  useEffect(() => {
    async function resolveArticleFromSlug() {
      if (routeSlug && !routeService) {
        try {
          setIsContentLoading(true);
          const targetedArticles = await fetchArticles({ slug: routeSlug.trim() });
          const matchedArticle = targetedArticles.find((item: any) => {
            const targetSlug = String(routeSlug).toLowerCase().trim();
            const itemSlug = String(item.slug || '').toLowerCase().trim();
            return itemSlug === targetSlug;
          });

          if (matchedArticle) {
            setService(matchedArticle);
          } else {
            setService((prev: any) => ({ ...prev, title: 'Tour Not Found' }));
            setIsContentLoading(false);
          }
        } catch (error) {
          console.error('Failed resolving deep link content slug structure:', error);
          setIsContentLoading(false);
        }
      }
    }
    resolveArticleFromSlug();
  }, [routeSlug, routeService]);

  // Check whether this tour is already bookmarked by the logged-in user
  useEffect(() => {
    let active = true;
    async function checkIfFavorited() {
      if (!service.id) return;
      try {
        const favs = await fetchUserFavorites();
        if (!active) return;
        const match = favs.find((f) => f.articleId === String(service.id));
        setFavoriteId(match ? match.id : null);
      } catch (err) {
        console.error('Failed checking favorite status:', err);
      }
    }
    checkIfFavorited();
    return () => {
      active = false;
    };
  }, [service.id]);

  // Lazy load full Strapi rich-text body for this tour
  useEffect(() => {
    async function loadFullArticleBody() {
      if (!service.id) {
        if (!routeSlug) {
          setIsContentLoading(false);
        }
        return;
      }

      try {
        setIsContentLoading(true);
        const contentData = await fetchArticleContent(service.id);
        setArticleContent(contentData);
      } catch (error) {
        console.error('Failed loading rich text body:', error);
      } finally {
        setIsContentLoading(false);
      }
    }

    loadFullArticleBody();
  }, [service.id, routeSlug]);

  // Load related blogs linked to this tour in Strapi
  useEffect(() => {
    let active = true;
    async function loadRelatedBlogs() {
      const directBlogs = service?.blogs || service?.relatedBlogs;
      if (Array.isArray(directBlogs) && directBlogs.length > 0) {
        setLinkedBlogs(
          directBlogs.map((b: any, idx: number) => ({
            id: String(b.documentId || b.id || idx),
            title: b.title || '',
            slug: b.slug || '',
            summary: b.summary || b.description || '',
            publishedAt: b.publishedAt || '',
            image: b.image?.url || '',
            content: b.content || [],
            relatedArticles: [],
          }))
        );
        return;
      }

      if (!service.id && !service.slug) return;
      try {
        setIsBlogsLoading(true);
        const allBlogs = await fetchBlogs(1, 50);
        if (!active) return;

        const matching = allBlogs.filter((blog) =>
          blog.relatedArticles?.some(
            (rel) =>
              (service.id && String(rel.id) === String(service.id)) ||
              (service.slug &&
                rel.slug &&
                String(rel.slug).toLowerCase().trim() ===
                  String(service.slug).toLowerCase().trim())
          )
        );
        setLinkedBlogs(matching);
      } catch (err) {
        console.error('Failed loading related blogs:', err);
      } finally {
        if (active) setIsBlogsLoading(false);
      }
    }

    loadRelatedBlogs();
    return () => {
      active = false;
    };
  }, [service.id, service.slug, service?.blogs, service?.relatedBlogs]);

  // Handle back navigation safely for ExploreStack ('ExplorePlaces', 'ContactUs', 'BookingDetails', 'AboutUs', 'Policy')
  const handleBackNavigation = () => {
    const state = navigation?.getState?.();
    const hasPreviousRouteInStack =
      typeof state?.index === 'number' && state.index > 0;

    if (hasPreviousRouteInStack && navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    if (state?.routeNames?.includes('ExplorePlaces')) {
      navigation.reset({
        index: 0,
        routes: [{ name: 'ExplorePlaces' }],
      });
      return;
    }

    const parentNav = navigation?.getParent?.();
    if (parentNav) {
      parentNav.navigate('Explore', { screen: 'ExplorePlaces' });
      return;
    }

    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    }
  };

  // Toggle favorite status with guest login prompt and optimistic update
    const handleToggleFavorite = async () => {
    if (!service.id || isTogglingFavorite) return;

    const token = await getAuthToken();
    if (!token) {
      const navigateToLogin = () => {
        const parentNav = navigation?.getParent?.();
        if (parentNav) {
          parentNav.navigate('Profile', { screen: 'LoginMain' });
        } else {
          navigation?.navigate('Profile', { screen: 'LoginMain' });
        }
      };

      // Option A: Navigate immediately to LoginMain
      navigateToLogin();

      // Option B (if you want the popup first, comment out navigateToLogin() above and uncomment below):
      // promptLoginForFavorites(navigateToLogin);
      return;
    }

    setIsTogglingFavorite(true);
    const prevFavId = favoriteId;

    if (prevFavId && prevFavId !== 'pending') {
      setFavoriteId(null);
      const ok = await removeFavorite(prevFavId);
      if (!ok) {
        setFavoriteId(prevFavId);
      }
    } else {
      setFavoriteId('pending');
      const created = await addFavorite({ articleId: String(service.id) });
      setFavoriteId(created ? created.id : null);
    }

    setIsTogglingFavorite(false);
  };


  // Share current tour link using the exact browser deep-link URL
  const handleShareTour = async () => {
    const slugPart = String(service.slug || routeSlug || '').trim();
    const origin =
      Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : PRODUCTION_WEB_ORIGIN;

    let shareUrl = slugPart ? `${origin}/explore/${encodeURIComponent(slugPart)}` : origin;
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      window.location?.href &&
      slugPart &&
      window.location.href.toLowerCase().includes(slugPart.toLowerCase())
    ) {
      shareUrl = window.location.href;
    }

    const message = `Check out "${service.title}"${
      service.location ? ` in ${service.location}` : ''
    } on Escapade on Wheels!\n${shareUrl}`;

    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: service.title || 'Escapade on Wheels Tour',
          text: message,
          url: shareUrl,
        });
        return;
      }

      await Share.share({
        title: service.title || 'Escapade on Wheels Tour',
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
        window.alert('Tour link copied to clipboard!');
      } else if (error?.name !== 'AbortError') {
        console.warn('Share failed:', error);
      }
    }
  };

  // Direct WhatsApp Enquiry with pre-filled tour details
  const handleWhatsAppEnquiry = async () => {
    const tourTitle = service.title && service.title !== 'Loading...' ? service.title : 'a tour';
    const durationPart =
      service.duration && service.duration > 0 ? ` (${service.duration} Days)` : '';
    const pricePart = service.price ? ` listed at ${service.price}` : '';
    const text = `Hi Escapade on Wheels! I'm interested in booking/enquiring about "${tourTitle}"${durationPart}${pricePart}. Please share available dates and details.`;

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
    const telUrl = `tel:${SUPPORT_PHONE}`;
    try {
      await Linking.openURL(telUrl);
    } catch (err) {
      console.error('Failed opening dialer:', err);
    }
  };

  // Split Strapi H3 sections into Overview vs Itinerary, and split Itinerary cards by bold text / Day X:
  const { overviewSections, itineraryCards } = useMemo(() => {
    if (!Array.isArray(articleContent) || articleContent.length === 0) {
      return { overviewSections: [], itineraryCards: [] };
    }

    const allSections: ContentSection[] = [];
    let current: ContentSection = {
      id: 'intro-0',
      heading: '',
      blocks: [],
    };

    articleContent.forEach((node, idx) => {
      if (node.type === 'heading') {
        const headingText = extractText(node.children).trim();
        if (current.heading || current.blocks.length > 0) {
          allSections.push(current);
        }
        current = {
          id: `sec-${idx}`,
          heading: headingText,
          blocks: [],
        };
      } else {
        const hasContent =
          node.type === 'list'
            ? Array.isArray(node.children) && node.children.length > 0
            : extractText(node.children).trim().length > 0;
        if (hasContent) {
          current.blocks.push(node);
        }
      }
    });

    if (current.heading || current.blocks.length > 0) {
      allSections.push(current);
    }

    const overview: ContentSection[] = [];
    const rawItinerarySections: ContentSection[] = [];
    let inItineraryBlock = false;

    allSections.forEach((sec) => {
      const lower = sec.heading.toLowerCase();

      if (
        lower.includes('itinerary') ||
        lower.includes('day-wise') ||
        lower.includes('day wise') ||
        lower.includes('schedule')
      ) {
        inItineraryBlock = true;
        if (sec.blocks.length > 0) {
          rawItinerarySections.push(sec);
        }
        return;
      }

      if (
        lower.includes('inclusion') ||
        lower.includes('exclusion') ||
        lower.includes('included') ||
        lower.includes('not included') ||
        lower.includes('highlight') ||
        lower.includes('note') ||
        lower.includes('policy') ||
        lower.includes('things to carry') ||
        lower.includes('cancellation') ||
        lower.includes('cost')
      ) {
        inItineraryBlock = false;
        overview.push(sec);
        return;
      }

      const isDayHeading = /^day\s*\d+/i.test(sec.heading);
      if (isDayHeading || inItineraryBlock) {
        rawItinerarySections.push(sec);
      } else {
        overview.push(sec);
      }
    });

    const parseDayHeader = (rawHeader: string, fallbackIndex: number) => {
      const cleaned = rawHeader.replace(/\s+/g, ' ').trim();
      const dayMatch = cleaned.match(/^(day\s*\d+)\s*[:\-–.]?\s*(.*)$/i);
      if (dayMatch) {
        const rawBadge = dayMatch[1].replace(/\s+/g, ' ').trim();
        const formattedBadge = rawBadge.replace(/^day/i, 'Day') + ':';
        const remainingTitle = dayMatch[2].trim();
        return {
          dayBadge: formattedBadge,
          title: remainingTitle,
        };
      }
      return {
        dayBadge: `Day ${fallbackIndex + 1}:`,
        title: cleaned,
      };
    };

    const cards: ItineraryCardItem[] = [];

    const extractCardsFromSection = (sec: ContentSection) => {
      const secHeadingLower = sec.heading.toLowerCase();
      const isGenericItineraryHeading =
        !sec.heading ||
        secHeadingLower.includes('itinerary') ||
        secHeadingLower.includes('day-wise') ||
        secHeadingLower.includes('day wise') ||
        secHeadingLower.includes('schedule');

      let activeCard: ItineraryCardItem | null = null;

      if (!isGenericItineraryHeading) {
        const parsed = parseDayHeader(sec.heading, cards.length);
        activeCard = {
          id: `${sec.id}-head`,
          dayBadge: parsed.dayBadge,
          title: parsed.title,
          blocks: [],
        };
      }

      sec.blocks.forEach((node, blockIdx) => {
        if (node.type === 'paragraph' && Array.isArray(node.children)) {
          const nonEmptyChildren = node.children.filter(
            (c: any) => typeof c?.text === 'string' && c.text.length > 0
          );
          const fullText = extractText(nonEmptyChildren).trim();
          if (!fullText) return;

          const leadingBoldChildren: any[] = [];
          const trailingChildren: any[] = [];
          let foundBoldPrefix = false;

          for (let i = 0; i < nonEmptyChildren.length; i++) {
            const child = nonEmptyChildren[i];
            if (!foundBoldPrefix && !child.text.trim()) {
              continue;
            }
            if (child.bold && trailingChildren.length === 0) {
              foundBoldPrefix = true;
              leadingBoldChildren.push(child);
            } else {
              trailingChildren.push(child);
            }
          }

          const boldHeaderText = extractText(leadingBoldChildren).trim();
          const trailingText = extractText(trailingChildren)
            .replace(/^[:\-–\s]+/, '')
            .trim();

          const isBoldCardStarter =
            boldHeaderText.length > 0 &&
            (/^day\s*\d+/i.test(boldHeaderText) || trailingText.length === 0 || boldHeaderText.endsWith(':'));

          if (isBoldCardStarter) {
            if (activeCard) {
              cards.push(activeCard);
            }
            const parsed = parseDayHeader(boldHeaderText, cards.length);
            activeCard = {
              id: `${sec.id}-b-${blockIdx}`,
              dayBadge: parsed.dayBadge,
              title: parsed.title,
              blocks: trailingText
                ? [
                    {
                      type: 'paragraph',
                      children: [{ type: 'text', text: trailingText }],
                    },
                  ]
                : [],
            };
            return;
          }
        }

        if (!activeCard) {
          activeCard = {
            id: `${sec.id}-fallback-${blockIdx}`,
            dayBadge: `Day ${cards.length + 1}:`,
            title: '',
            blocks: [],
          };
        }
        activeCard.blocks.push(node);
      });

      if (activeCard) {
        cards.push(activeCard);
      }
    };

    rawItinerarySections.forEach((sec) => extractCardsFromSection(sec));

    return { overviewSections: overview, itineraryCards: cards };
  }, [articleContent]);

  const renderInlineText = (children: any[]) => {
    if (!Array.isArray(children)) return null;
    return children.map((child, idx) => {
      const inlineStyle = [
        child.bold && { fontWeight: '700' as const },
        child.italic && { fontStyle: 'italic' as const },
        child.underline && { textDecorationLine: 'underline' as const },
      ].filter(Boolean);

      return (
        <Text key={idx} style={inlineStyle}>
          {child.text}
        </Text>
      );
    });
  };

  // Renders Overview blocks with dedicated styling for Included (green ticks) & Not Included (red crosses)
  const renderOverviewBlocks = (section: ContentSection) => {
    const normalizedHeading = section.heading.toLowerCase().trim();
    const startsWithExclusion =
      normalizedHeading.includes('not included') || normalizedHeading.includes('exclusion');
    const startsWithInclusion =
      !startsWithExclusion &&
      (normalizedHeading.includes('included') || normalizedHeading.includes('inclusion'));

    let mode: 'default' | 'included' | 'excluded' = startsWithExclusion
      ? 'excluded'
      : startsWithInclusion
      ? 'included'
      : 'default';

    return section.blocks.map((node, index) => {
      if (node.type === 'paragraph') {
        const plain = extractText(node.children).trim();
        if (!plain) return null;

        const cleanLabel = plain.replace(/[:\-–]+$/, '').trim().toLowerCase();

        if (cleanLabel === 'included' || cleanLabel === 'inclusions' || cleanLabel === "what's included") {
          mode = 'included';
          return (
            <View key={index} style={[styles.sectionHeaderRow, { marginTop: 18 }]}>
              <View style={styles.headingAccentBar} />
              <Text style={styles.sectionHeading}>{plain.replace(/[:]+$/, '')}</Text>
            </View>
          );
        }

        if (
          cleanLabel === 'not included' ||
          cleanLabel === 'exclusions' ||
          cleanLabel === "what's not included"
        ) {
          mode = 'excluded';
          return (
            <View key={index} style={[styles.sectionHeaderRow, { marginTop: 18 }]}>
              <View style={styles.headingAccentBar} />
              <Text style={styles.sectionHeading}>{plain.replace(/[:]+$/, '')}</Text>
            </View>
          );
        }

        if (mode === 'included') {
          return (
            <View key={index} style={styles.includedRowCard}>
              <CheckCircle size={20} color="#16A34A" weight="fill" />
              <Text style={styles.includedItemText}>{renderInlineText(node.children)}</Text>
            </View>
          );
        }

        if (mode === 'excluded') {
          return (
            <View key={index} style={styles.excludedRowCard}>
              <XCircle size={20} color="#DC2626" weight="fill" />
              <Text style={styles.excludedItemText}>{renderInlineText(node.children)}</Text>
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
        if (mode === 'included') {
          return (
            <View key={index} style={styles.statusListGroup}>
              {node.children?.map((listItem: any, itemIdx: number) => (
                <View key={itemIdx} style={styles.includedRowCard}>
                  <CheckCircle size={20} color="#16A34A" weight="fill" />
                  <Text style={styles.includedItemText}>
                    {renderInlineText(listItem.children)}
                  </Text>
                </View>
              ))}
            </View>
          );
        }

        if (mode === 'excluded') {
          return (
            <View key={index} style={styles.statusListGroup}>
              {node.children?.map((listItem: any, itemIdx: number) => (
                <View key={itemIdx} style={styles.excludedRowCard}>
                  <XCircle size={20} color="#DC2626" weight="fill" />
                  <Text style={styles.excludedItemText}>
                    {renderInlineText(listItem.children)}
                  </Text>
                </View>
              ))}
            </View>
          );
        }

        return (
          <View key={index} style={styles.highlightGrid}>
            {node.children?.map((listItem: any, itemIdx: number) => (
              <View
                key={itemIdx}
                style={[styles.highlightChip, isDesktop && styles.highlightChipDesktop]}
              >
                <CheckCircle size={18} color={colors.primary} weight="fill" />
                <Text style={styles.highlightChipText}>
                  {renderInlineText(listItem.children)}
                </Text>
              </View>
            ))}
          </View>
        );
      }

      return null;
    });
  };

  const renderItineraryBlocks = (blocks: StrapiRichTextContentNode[]) => {
    return blocks.map((node, index) => {
      if (node.type === 'paragraph') {
        const hasContent = node.children?.some((c: any) => c.text?.trim());
        if (!hasContent) return null;
        return (
          <Text key={index} style={styles.paragraph}>
            {renderInlineText(node.children)}
          </Text>
        );
      }

      if (node.type === 'list') {
        return (
          <View key={index} style={styles.itineraryBulletGroup}>
            {node.children?.map((listItem: any, itemIdx: number) => (
              <View key={itemIdx} style={styles.bulletRow}>
                <View style={styles.bulletDot} />
                <Text style={styles.bulletText}>{renderInlineText(listItem.children)}</Text>
              </View>
            ))}
          </View>
        );
      }

      return null;
    });
  };

  const handleOpenBlog = (blog: BlogPost) => {
    const params =
      Array.isArray(blog.content) && blog.content.length > 0
        ? { slug: blog.slug, blog }
        : { slug: blog.slug };

    const state = navigation?.getState?.();
    if (state?.routeNames?.includes('BlogDetails')) {
      navigation.navigate('BlogDetails', params);
      return;
    }

    const parentNav = navigation?.getParent?.();
    if (parentNav) {
      parentNav.navigate('Blogs', {
        screen: 'BlogDetails',
        params,
      });
      return;
    }

    navigation?.navigate('BlogDetails', params);
  };

  const isFavorited = Boolean(favoriteId);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Sticky Top Header with Deep-Link Safe Back Button, Favorite Button & Share Button */}
      <View style={styles.header}>
        <View style={styles.headerInner}>
          <TouchableOpacity style={styles.iconCircleButton} onPress={handleBackNavigation}>
            <ArrowLeft size={20} color={colors.dark} weight="bold" />
          </TouchableOpacity>

          <Text style={styles.headerTitle} numberOfLines={1}>
            Tour Details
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
              onPress={handleShareTour}
              accessibilityLabel="Share Tour"
            >
              <ShareNetwork size={20} color={colors.dark} weight="bold" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Prominent Yellow Package Cost Bar */}
      <View style={styles.costTickerRow}>
        <View style={styles.costTickerInner}>
          <Text style={styles.costLabel}>Package Cost:</Text>
          <View style={styles.yellowStickerBadge}>
            <Text style={styles.stickerText}>
              {service.price} <Text style={styles.stickerLabelText}>Onwards</Text>
              {service.duration !== undefined && service.duration > 0 && (
                <Text style={styles.stickerLabelText}>
                  {' • '}
                  {service.duration} {service.duration === 1 ? 'Day' : 'Days'}
                </Text>
              )}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: insets.bottom + 104 },
        ]}
      >
        <View style={styles.maxWidthContainer}>
          {/* Hero Card: Image + Title + Metadata */}
          <View style={styles.heroCard}>
            <View style={[styles.imageContainer, isDesktop && styles.imageContainerDesktop]}>
              <Image
                source={{ uri: service.image }}
                style={styles.image}
                resizeMode={isDesktop ? 'contain' : 'cover'}
              />
              {!isDesktop && (
                <LinearGradient
                  colors={['transparent', 'rgba(0,0,0,0.45)']}
                  style={styles.gradient}
                />
              )}
            </View>

            <View style={styles.titleSection}>
              <Text style={[styles.title, isDesktop && styles.titleDesktop]}>
                {service.title}
              </Text>

              <View style={styles.metaPillsRow}>
                {!!service.location && (
                  <View style={styles.metaPill}>
                    <MapPin size={15} color={colors.primary} weight="bold" />
                    <Text style={styles.metaPillText}>{service.location}</Text>
                  </View>
                )}

                {service.duration !== undefined && service.duration > 0 && (
                  <View style={styles.metaPill}>
                    <Clock size={15} color={colors.primary} weight="bold" />
                    <Text style={styles.metaPillText}>
                      {service.duration} {service.duration === 1 ? 'Day' : 'Days'}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* 3-Tab Segmented Bar */}
          <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'overview' && styles.tabButtonActive]}
              onPress={() => setActiveTab('overview')}
              activeOpacity={0.8}
            >
              <Compass
                size={17}
                color={activeTab === 'overview' ? colors.primary : '#64748B'}
                weight={activeTab === 'overview' ? 'fill' : 'bold'}
              />
              <Text
                style={[styles.tabLabel, activeTab === 'overview' && styles.tabLabelActive]}
              >
                Overview
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'itinerary' && styles.tabButtonActive]}
              onPress={() => setActiveTab('itinerary')}
              activeOpacity={0.8}
            >
              <ListChecks
                size={17}
                color={activeTab === 'itinerary' ? colors.primary : '#64748B'}
                weight={activeTab === 'itinerary' ? 'fill' : 'bold'}
              />
              <Text
                style={[styles.tabLabel, activeTab === 'itinerary' && styles.tabLabelActive]}
              >
                Itinerary
                {itineraryCards.length > 0 ? ` (${itineraryCards.length})` : ''}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'stories' && styles.tabButtonActive]}
              onPress={() => setActiveTab('stories')}
              activeOpacity={0.8}
            >
              <BookOpenText
                size={17}
                color={activeTab === 'stories' ? colors.primary : '#64748B'}
                weight={activeTab === 'stories' ? 'fill' : 'bold'}
              />
              <Text style={[styles.tabLabel, activeTab === 'stories' && styles.tabLabelActive]}>
                Stories
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tab Content Area */}
          {isContentLoading ? (
            <View style={styles.loaderCard}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading tour details...</Text>
            </View>
          ) : (
            <>
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <View style={styles.tabContentWrapper}>
                  {overviewSections.length > 0 ? (
                    overviewSections.map((sec) => (
                      <View key={sec.id} style={styles.editorialCard}>
                        {!!sec.heading && (
                          <View style={styles.sectionHeaderRow}>
                            <View style={styles.headingAccentBar} />
                            <Text style={styles.sectionHeading}>{sec.heading}</Text>
                          </View>
                        )}
                        {renderOverviewBlocks(sec)}
                      </View>
                    ))
                  ) : (
                    <View style={styles.editorialCard}>
                      <Text style={styles.emptyStateText}>
                        Overview details for this tour will be updated soon.
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {/* TAB 2: ITINERARY (Split by bold text with "Day X:" pill badge) */}
              {activeTab === 'itinerary' && (
                <View style={styles.tabContentWrapper}>
                  {itineraryCards.length > 0 ? (
                    itineraryCards.map((dayCard) => (
                      <View key={dayCard.id} style={styles.itineraryCard}>
                        <View style={styles.itineraryHeader}>
                          <View style={styles.dayBadgePill}>
                            <Text style={styles.dayBadgePillText}>{dayCard.dayBadge}</Text>
                          </View>
                          {!!dayCard.title && (
                            <Text style={styles.itineraryHeading}>{dayCard.title}</Text>
                          )}
                        </View>
                        {dayCard.blocks.length > 0 && (
                          <View style={styles.itineraryBody}>
                            {renderItineraryBlocks(dayCard.blocks)}
                          </View>
                        )}
                      </View>
                    ))
                  ) : (
                    <View style={styles.editorialCard}>
                      <Text style={styles.emptyStateText}>
                        Detailed day-by-day itinerary is not listed separately for this tour.
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {/* TAB 3: STORIES & REVIEWS */}
              {activeTab === 'stories' && (
                <View style={styles.tabContentWrapper}>
                  <View style={styles.editorialCard}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.headingAccentBar} />
                      <Text style={styles.sectionHeading}>Related Travel Stories & Blogs</Text>
                    </View>

                    {isBlogsLoading ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.primary}
                        style={{ marginVertical: 16 }}
                      />
                    ) : linkedBlogs.length > 0 ? (
                      <View style={[styles.blogsGrid, isDesktop && styles.blogsGridDesktop]}>
                        {linkedBlogs.map((blog) => (
                          <TouchableOpacity
                            key={blog.id}
                            style={[styles.blogCard, isDesktop && styles.blogCardDesktop]}
                            activeOpacity={0.85}
                            onPress={() => handleOpenBlog(blog)}
                          >
                            {!!blog.image && (
                              <Image source={{ uri: blog.image }} style={styles.blogImage} />
                            )}
                            <View style={styles.blogBody}>
                              {!!blog.publishedAt && (
                                <View style={styles.blogDateRow}>
                                  <CalendarBlank size={13} color={colors.gray} />
                                  <Text style={styles.blogDateText}>
                                    {new Date(blog.publishedAt).toLocaleDateString('en-IN', {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric',
                                    })}
                                  </Text>
                                </View>
                              )}
                              <Text style={styles.blogTitle} numberOfLines={2}>
                                {blog.title}
                              </Text>
                              {!!blog.summary && (
                                <Text style={styles.blogSummary} numberOfLines={2}>
                                  {blog.summary}
                                </Text>
                              )}
                              <View style={styles.blogLinkRow}>
                                <Text style={styles.blogLinkText}>Read Travel Story</Text>
                                <ArrowUpRight size={16} color={colors.primary} weight="bold" />
                              </View>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </View>
                    ) : (
                      <Text style={styles.emptyStateText}>
                        No travel stories linked to this expedition yet. Explore all stories in the
                        Blogs tab!
                      </Text>
                    )}
                  </View>

                  <View style={styles.editorialCard}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.headingAccentBar} />
                      <Text style={styles.sectionHeading}>Traveler Reviews</Text>
                    </View>
                    <View style={styles.reviewsPlaceholderBox}>
                      <Star size={28} color="#F59E0B" weight="duotone" />
                      <Text style={styles.reviewsPlaceholderTitle}>
                        Verified Traveler Reviews Coming Soon
                      </Text>
                      <Text style={styles.reviewsPlaceholderSub}>
                        We are collecting verified feedback and trip ratings from our past
                        explorers on this route.
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* Sticky Bottom Booking / Enquiry CTA Bar */}
      <View style={[styles.stickyCtaBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.stickyCtaInner}>
          <View style={styles.ctaPriceCol}>
            <Text style={styles.ctaPriceLabel}>STARTING FROM</Text>
            <View style={styles.ctaPriceValueRow}>
              <Text style={styles.ctaPriceValue}>{service.price || 'On Request'}</Text>
              {service.duration !== undefined && service.duration > 0 && (
                <Text style={styles.ctaDurationSub}>
                  {' '}
                  • {service.duration} {service.duration === 1 ? 'Day' : 'Days'}
                </Text>
              )}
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
              <Text style={styles.whatsappCtaText}>Enquire Now</Text>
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

  costTickerRow: {
    backgroundColor: '#FAFFA0',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    alignItems: 'center',
  },
  costTickerInner: {
    width: '100%',
    maxWidth: 980,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  costLabel: {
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
    fontSize: 15,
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
    height: 420,
  },
  image: { width: '100%', height: '100%' },
  gradient: { ...StyleSheet.absoluteFillObject },
  titleSection: {
    padding: 18,
  },
  title: {
    fontSize: 22,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginBottom: 10,
  },
  titleDesktop: {
    fontSize: 28,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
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

  highlightGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 6,
  },
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 8,
    width: '100%',
  },
  highlightChipDesktop: {
    width: '48.8%',
  },
  highlightChipText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#1E293B',
    flex: 1,
  },

  statusListGroup: {
    gap: 8,
    marginVertical: 4,
  },
  includedRowCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
    marginBottom: 8,
  },
  includedItemText: {
    fontSize: 14.5,
    lineHeight: 21,
    color: '#14532D',
    flex: 1,
    fontFamily: typography.medium,
  },
  excludedRowCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
    marginBottom: 8,
  },
  excludedItemText: {
    fontSize: 14.5,
    lineHeight: 21,
    color: '#7F1D1D',
    flex: 1,
    fontFamily: typography.medium,
  },

  itineraryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  itineraryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  dayBadgePill: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1.5,
    borderColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBadgePillText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.3,
  },
  itineraryHeading: {
    fontSize: 16.5,
    fontFamily: typography.bold,
    color: '#0F172A',
    flex: 1,
  },
  itineraryBody: {
    paddingLeft: 4,
  },
  itineraryBulletGroup: {
    gap: 8,
    marginTop: 4,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginTop: 8,
  },
  bulletText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: '#334155',
    flex: 1,
  },

  blogsGrid: {
    gap: 12,
  },
  blogsGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  blogCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    width: '100%',
  },
  blogCardDesktop: {
    width: '48.8%',
  },
  blogImage: {
    width: '100%',
    height: 150,
    backgroundColor: '#E2E8F0',
  },
  blogBody: {
    padding: 14,
  },
  blogDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  blogDateText: {
    fontSize: 12,
    color: '#64748B',
  },
  blogTitle: {
    fontSize: 16,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginBottom: 4,
  },
  blogSummary: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#475569',
    marginBottom: 10,
  },
  blogLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  blogLinkText: {
    fontSize: 13.5,
    fontFamily: typography.bold,
    color: colors.primary,
  },

  reviewsPlaceholderBox: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reviewsPlaceholderTitle: {
    fontSize: 15,
    fontFamily: typography.bold,
    color: '#1E293B',
    marginTop: 8,
    marginBottom: 4,
  },
  reviewsPlaceholderSub: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 420,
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

  // Sticky Bottom CTA Bar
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
    fontSize: 19,
    fontFamily: typography.bold,
    color: '#0F172A',
  },
  ctaDurationSub: {
    fontSize: 13,
    fontFamily: typography.medium,
    color: '#64748B',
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
