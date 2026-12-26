import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import {
  CalendarBlank,
  ArrowRight,
  BookOpenText,
  Clock,
  Compass,
  MagnifyingGlass,
  XCircle,
  Heart,
} from 'phosphor-react-native';

import AppHeader from '../../components/headers/AppHeader';
import FadeInView from '../../components/animations/FadeInView';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import {
  BlogPost,
  fetchBlogs,
  fetchUserFavorites,
  addFavorite,
  removeFavorite,
  getAuthToken,
  promptLoginForFavorites,
} from '../../mock/data';

// Helper to recursively extract all plain text from Strapi rich-text content nodes
const extractPlainTextFromBlocks = (nodes: any): string => {
  if (!Array.isArray(nodes)) return '';
  const chunks: string[] = [];

  const traverse = (list: any[]) => {
    for (const node of list) {
      if (!node || typeof node !== 'object') continue;
      if (typeof node.text === 'string') {
        chunks.push(node.text);
      }
      if (Array.isArray(node.children)) {
        traverse(node.children);
      }
    }
  };

  traverse(nodes);
  return chunks.join(' ');
};

export default function BlogListScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();

  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteMap, setFavoriteMap] = useState<Record<string, string>>({});

  const isLargeScreen = width >= 768;
  const numColumns = isLargeScreen ? (width >= 1120 ? 3 : 2) : 1;

  useEffect(() => {
    let active = true;
    fetchBlogs(1, 50).then((data) => {
      if (active) {
        setBlogs(data);
        setIsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Refresh user's bookmarked blogs whenever the screen gains focus
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const loadFavorites = async () => {
        try {
          const favs = await fetchUserFavorites();
          if (!isMounted) return;
          const map: Record<string, string> = {};
          favs.forEach((f) => {
            if (f.blogId) {
              map[f.blogId] = f.id;
            }
          });
          setFavoriteMap(map);
        } catch (err) {
          console.error('Failed loading blog favorites:', err);
        }
      };
      loadFavorites();
      return () => {
        isMounted = false;
      };
    }, [])
  );

  const handleToggleFavorite = useCallback(
    async (blog: BlogPost) => {
      if (!blog?.id) return;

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

      const existingFavId = favoriteMap[blog.id];
      if (existingFavId === 'pending') return;

      if (existingFavId) {
        // Optimistically remove from favorites
        setFavoriteMap((prev) => {
          const updated = { ...prev };
          delete updated[blog.id];
          return updated;
        });

        const ok = await removeFavorite(existingFavId);
        if (!ok) {
          setFavoriteMap((prev) => ({ ...prev, [blog.id]: existingFavId }));
        }
      } else {
        // Optimistically add to favorites
        setFavoriteMap((prev) => ({ ...prev, [blog.id]: 'pending' }));

        const created = await addFavorite({ blogId: blog.id });
        if (created) {
          setFavoriteMap((prev) => ({ ...prev, [blog.id]: created.id }));
        } else {
          setFavoriteMap((prev) => {
            const updated = { ...prev };
            delete updated[blog.id];
            return updated;
          });
        }
      }
    },
    [favoriteMap, navigation]
  );

  // Pre-build searchable full-text index (title + summary + tags + full rich-text body)
  const searchableBlogs = useMemo(() => {
    return blogs.map((blog) => {
      const bodyText = extractPlainTextFromBlocks(blog.content);
      const tagsText = Array.isArray((blog as any).tags)
        ? (blog as any).tags.join(' ')
        : typeof (blog as any).tags === 'string'
        ? (blog as any).tags
        : '';
      const combinedText = `${blog.title || ''} ${blog.summary || ''} ${tagsText} ${bodyText}`
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

      return {
        blog,
        combinedText,
      };
    });
  }, [blogs]);

  // Filter blogs across title, summary, tags, and full article content
  const filteredBlogs = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) return blogs;

    const terms = trimmed.split(/\s+/).filter(Boolean);
    return searchableBlogs
      .filter(({ combinedText }) => terms.every((term) => combinedText.includes(term)))
      .map(({ blog }) => blog);
  }, [blogs, searchableBlogs, searchQuery]);

  const getEstimatedReadTime = (blog: BlogPost) => {
    if (!blog?.content || !Array.isArray(blog.content)) return '3 min read';
    const plainText = extractPlainTextFromBlocks(blog.content);
    const wordCount = plainText.trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(1, Math.round(wordCount / 200));
    return `${mins} min read`;
  };

  const renderBlogCard = useCallback(
    ({ item }: { item: BlogPost }) => {
      const formattedDate = item.publishedAt
        ? new Date(item.publishedAt).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : '';
      const readTime = getEstimatedReadTime(item);
      const isFavorited = Boolean(favoriteMap[item.id]);

      return (
        <View style={isLargeScreen ? styles.gridCardWrapper : styles.singleCardWrapper}>
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.88}
            onPress={() =>
              navigation.navigate('BlogDetails', {
                slug: item.slug,
                blog: item,
              })
            }
          >
            {item.image ? (
              <View style={styles.imageContainer}>
                <Image source={{ uri: item.image }} style={styles.cardImage} resizeMode="cover" />
                <View style={styles.floatingStoryBadge}>
                  <BookOpenText size={12} color={colors.primary} weight="bold" />
                  <Text style={styles.floatingStoryBadgeText}>TRAVEL STORY</Text>
                </View>

                <TouchableOpacity
                  style={styles.favoriteButton}
                  activeOpacity={0.8}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    handleToggleFavorite(item);
                  }}
                  accessibilityLabel={isFavorited ? 'Remove story from favorites' : 'Save story to favorites'}
                >
                  <Heart
                    size={19}
                    color={isFavorited ? '#EF4444' : '#1E293B'}
                    weight={isFavorited ? 'fill' : 'bold'}
                  />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.fallbackTopStrip}>
                <View style={styles.inlineStoryBadge}>
                  <BookOpenText size={12} color={colors.primary} weight="bold" />
                  <Text style={styles.floatingStoryBadgeText}>TRAVEL STORY</Text>
                </View>

                <TouchableOpacity
                  style={styles.inlineFavoriteButton}
                  activeOpacity={0.8}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    handleToggleFavorite(item);
                  }}
                  accessibilityLabel={isFavorited ? 'Remove story from favorites' : 'Save story to favorites'}
                >
                  <Heart
                    size={18}
                    color={isFavorited ? '#EF4444' : '#1E293B'}
                    weight={isFavorited ? 'fill' : 'bold'}
                  />
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.cardBody}>
              <View style={styles.metaPillsRow}>
                {!!formattedDate && (
                  <View style={styles.metaPill}>
                    <CalendarBlank size={13} color={colors.primary} weight="bold" />
                    <Text style={styles.metaPillText}>{formattedDate}</Text>
                  </View>
                )}
                <View style={styles.metaPill}>
                  <Clock size={13} color={colors.primary} weight="bold" />
                  <Text style={styles.metaPillText}>{readTime}</Text>
                </View>
              </View>

              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title}
              </Text>

              {!!item.summary && (
                <Text style={styles.cardSummary} numberOfLines={3}>
                  {item.summary}
                </Text>
              )}

              <View style={styles.cardFooter}>
                <View style={styles.readMorePill}>
                  <Text style={styles.readMoreText}>Read Full Story</Text>
                  <ArrowRight size={15} color={colors.primary} weight="bold" />
                </View>
              </View>
            </View>
          </TouchableOpacity>
        </View>
      );
    },
    [isLargeScreen, navigation, favoriteMap, handleToggleFavorite]
  );

  const heroHeaderElement = (
    <FadeInView delay={80} duration={600}>
      <View style={styles.heroBanner}>
        <View style={[styles.heroTopRow, isLargeScreen && styles.heroTopRowDesktop]}>
          <View style={styles.heroTextCol}>
            <View style={styles.heroBadge}>
              <Compass size={14} color={colors.primary} weight="bold" />
              <Text style={styles.heroBadgeText}>ESCAPADE JOURNAL</Text>
            </View>
            <Text style={[styles.heroHeading, isLargeScreen && styles.heroHeadingDesktop]}>
              Travel Stories & Guides
            </Text>
            <Text style={styles.heroSubtext}>
              Curated itineraries, offbeat destinations, and practical road-trip tips from our explorers.
            </Text>
          </View>

          <View style={[styles.searchBoxWrapper, isLargeScreen && styles.searchBoxWrapperDesktop]}>
            <View style={styles.searchInputContainer}>
              <MagnifyingGlass size={18} color="#64748B" weight="bold" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search destinations, tips, stories..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearchQuery('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <XCircle size={18} color="#94A3B8" weight="fill" />
                </TouchableOpacity>
              )}
            </View>

            {searchQuery.trim().length > 0 && (
              <Text style={styles.searchCountText}>
                {filteredBlogs.length} {filteredBlogs.length === 1 ? 'story' : 'stories'} matching "{searchQuery.trim()}"
              </Text>
            )}
          </View>
        </View>
      </View>
    </FadeInView>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <AppHeader notificationCount={0} />

      <View style={styles.mainLayoutLimiter}>
        {isLoading ? (
          <View style={styles.centerState}>
            {heroHeaderElement}
            <View style={styles.loaderBox}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.statusText}>Loading travel stories...</Text>
            </View>
          </View>
        ) : filteredBlogs.length > 0 ? (
          <FlatList
            key={`blog-cols-${numColumns}`}
            data={filteredBlogs}
            keyExtractor={(item) => item.id}
            renderItem={renderBlogCard}
            numColumns={numColumns}
            ListHeaderComponent={heroHeaderElement}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
          />
        ) : (
          <View style={styles.listContent}>
            {heroHeaderElement}
            <View style={styles.emptyCard}>
              <BookOpenText size={32} color="#94A3B8" weight="duotone" />
              <Text style={styles.emptyTitle}>
                {searchQuery.trim() ? 'No Matching Stories Found' : 'No Blog Posts Published Yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery.trim()
                  ? `We couldn't find any travel stories mentioning "${searchQuery.trim()}". Try another keyword or clear your search.`
                  : 'Check back soon for new travel guides, road trip logs, and expedition stories.'}
              </Text>
              {searchQuery.trim().length > 0 && (
                <TouchableOpacity
                  style={styles.clearSearchButton}
                  onPress={() => setSearchQuery('')}
                >
                  <Text style={styles.clearSearchButtonText}>Clear Search</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  mainLayoutLimiter: {
    flex: 1,
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 32,
  },
  columnWrapper: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },

  heroBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  heroTopRow: {
    flexDirection: 'column',
    gap: spacing.md,
  },
  heroTopRowDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xl,
  },
  heroTextCol: {
    flex: 1,
  },
  heroBadge: {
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
  heroBadgeText: {
    fontSize: 11,
    fontFamily: typography.bold,
    color: colors.primary,
    letterSpacing: 0.6,
  },
  heroHeading: {
    fontSize: 24,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginBottom: 6,
  },
  heroHeadingDesktop: {
    fontSize: 28,
  },
  heroSubtext: {
    fontSize: 15,
    lineHeight: 22,
    color: '#64748B',
    fontFamily: typography.regular,
  },

  searchBoxWrapper: {
    width: '100%',
  },
  searchBoxWrapperDesktop: {
    width: 340,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#0F172A',
    fontFamily: typography.regular,
    paddingVertical: 0,
    ...Platform.select({
      web: { outlineStyle: 'none' as any },
    }),
  },
  searchCountText: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 6,
    fontFamily: typography.medium,
  },

  singleCardWrapper: {
    width: '100%',
    marginBottom: spacing.md,
  },
  gridCardWrapper: {
    flex: 1,
  },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    ...cardShadow,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 210,
    backgroundColor: '#E2E8F0',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  floatingStoryBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 5,
  },
  favoriteButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  fallbackTopStrip: {
    paddingHorizontal: 16,
    paddingTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inlineStoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 5,
  },
  inlineFavoriteButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingStoryBadgeText: {
    fontSize: 10.5,
    fontFamily: typography.bold,
    color: colors.primary,
    letterSpacing: 0.5,
  },
  cardBody: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
  },
  metaPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 14,
    gap: 5,
  },
  metaPillText: {
    fontSize: 12,
    fontFamily: typography.medium,
    color: '#475569',
  },
  cardTitle: {
    fontSize: 18,
    fontFamily: typography.bold,
    color: '#0F172A',
    lineHeight: 24,
    marginBottom: 8,
  },
  cardSummary: {
    fontSize: 14,
    lineHeight: 21,
    color: '#475569',
    marginBottom: 14,
    fontFamily: typography.regular,
  },
  cardFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readMorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  readMoreText: {
    fontSize: 14,
    fontFamily: typography.bold,
    color: colors.primary,
  },

  centerState: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  loaderBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 48,
  },
  statusText: {
    fontSize: 14,
    color: colors.gray,
    marginTop: spacing.md,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginTop: 12,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 420,
  },
  clearSearchButton: {
    marginTop: 16,
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
  },
  clearSearchButtonText: {
    fontSize: 13.5,
    fontFamily: typography.bold,
    color: colors.primary,
  },
});
