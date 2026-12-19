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
} from 'phosphor-react-native';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { BlogPost, fetchBlogBySlug } from '../../mock/data';

export default function BlogDetailsScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktopViewport = width >= 768;

  const routeBlog: BlogPost | undefined = route?.params?.blog;
  const routeSlug: string | undefined = route?.params?.slug;

  const [blog, setBlog] = useState<BlogPost | null>(routeBlog || null);
  const [isLoading, setIsLoading] = useState(!routeBlog);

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

  const renderJsonToNative = (nodes: any[]) => {
    if (!Array.isArray(nodes) || nodes.length === 0) return null;

    return nodes.map((node, index) => {
      if (node.type === 'heading') {
        const hasContent = node.children?.some((c: any) => c.text?.trim());
        if (!hasContent) return null;

        return (
          <View key={index} style={styles.sectionHeadingRow}>
            <View style={styles.headingAccentBar} />
            <Text style={styles.sectionHeading}>{renderInlineText(node.children)}</Text>
          </View>
        );
      }

      if (node.type === 'paragraph') {
        const plainText = (node.children || [])
          .map((c: any) => c.text || '')
          .join('')
          .trim();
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
          <Text key={index} style={styles.bodyParagraph}>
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

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation?.goBack()}>
            <ArrowLeft size={20} color={colors.dark} weight="bold" />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Travel Blog</Text>
          <View style={styles.spacer} />
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading travel story...</Text>
        </View>
      ) : !blog ? (
        <View style={styles.loaderContainer}>
          <Text style={styles.loadingText}>Blog post not found.</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContainer, { paddingBottom: insets.bottom + 36 }]}
        >
          <View style={styles.maxWidthContainer}>
            <View style={styles.heroCard}>
              <View style={styles.heroTextBlock}>
                <View style={styles.storyBadge}>
                  <BookOpenText size={13} color={colors.primary} weight="bold" />
                  <Text style={styles.storyBadgeText}>TRAVEL STORY & GUIDE</Text>
                </View>

                <Text style={[styles.title, isDesktopViewport && styles.titleDesktop]}>
                  {blog.title}
                </Text>

                {!!blog.summary && (
                  <Text style={styles.heroSubtitle} numberOfLines={3}>
                    {blog.summary}
                  </Text>
                )}

                <View style={styles.metaPillsRow}>
                  {!!formattedPublishedDate && (
                    <View style={styles.metaPill}>
                      <CalendarBlank size={14} color={colors.primary} weight="bold" />
                      <Text style={styles.metaPillText}>Published {formattedPublishedDate}</Text>
                    </View>
                  )}
                  <View style={styles.metaPill}>
                    <Clock size={14} color={colors.primary} weight="bold" />
                    <Text style={styles.metaPillText}>{estimatedReadTime}</Text>
                  </View>
                </View>
              </View>

              {!!blog.image && (
                <View style={styles.coverImageWrapper}>
                  <Image
                    source={{ uri: blog.image }}
                    style={[styles.coverImage, isDesktopViewport && styles.coverImageDesktop]}
                    resizeMode="cover"
                  />
                </View>
              )}
            </View>

            <View style={[styles.articleCard, isDesktopViewport && styles.articleCardDesktop]}>
              {renderJsonToNative(blog.content)}
            </View>

            {blog.relatedArticles && blog.relatedArticles.length > 0 && (
              <View style={styles.relatedSection}>
                <View style={styles.relatedHeaderRow}>
                  <Compass size={21} color={colors.primary} weight="bold" />
                  <Text style={styles.relatedHeading}>Featured Tours in This Story</Text>
                </View>

                <View style={[styles.toursGrid, isDesktopViewport && styles.toursGridDesktop]}>
                  {blog.relatedArticles.map((tour) => (
                    <TouchableOpacity
                      key={tour.id}
                      style={[styles.tourCard, isDesktopViewport && styles.tourCardDesktop]}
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
        </ScrollView>
      )}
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    alignItems: 'center',
  },
  topBarInner: {
    width: '100%',
    maxWidth: 880,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    fontSize: 17,
    fontFamily: typography.bold,
    color: colors.dark,
  },
  spacer: { width: 36 },

  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  loadingText: { fontSize: 14, color: colors.gray, marginTop: 8 },

  scrollContainer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    alignItems: 'center',
  },
  maxWidthContainer: {
    width: '100%',
    maxWidth: 880,
  },

  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  heroTextBlock: {
    marginBottom: spacing.sm,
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
    marginBottom: spacing.sm,
  },
  storyBadgeText: {
    fontSize: 11,
    fontFamily: typography.bold,
    color: colors.primary,
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 24,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginBottom: 8,
  },
  titleDesktop: {
    fontSize: 30,
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#64748B',
    marginBottom: spacing.md,
    fontFamily: typography.regular,
  },
  metaPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  metaPillText: {
    fontSize: 12.5,
    fontFamily: typography.medium,
    color: '#475569',
  },
  coverImageWrapper: {
    marginTop: spacing.md,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
  },
  coverImage: {
    width: '100%',
    height: 230,
  },
  coverImageDesktop: {
    height: 380,
  },

  articleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  articleCardDesktop: {
    padding: spacing.xl,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    gap: 10,
  },
  headingAccentBar: {
    width: 4,
    height: 20,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  sectionHeading: {
    fontSize: 18.5,
    fontFamily: typography.bold,
    color: '#0F172A',
    flex: 1,
  },
  bodyParagraph: {
    fontSize: 15.5,
    lineHeight: 25,
    color: '#334155',
    marginBottom: spacing.md,
    fontFamily: typography.regular,
  },
  listCalloutBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: spacing.md,
    marginVertical: spacing.sm,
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

  relatedSection: {
    marginBottom: spacing.md,
  },
  relatedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.md,
  },
  relatedHeading: {
    fontSize: 19,
    fontFamily: typography.bold,
    color: '#0F172A',
  },
  toursGrid: {
    gap: spacing.md,
  },
  toursGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tourCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'space-between',
    width: '100%',
    ...cardShadow,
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
    backgroundColor: '#F8FAFC',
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
    borderTopColor: '#F1F5F9',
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
});
