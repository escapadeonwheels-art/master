import { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import * as SecureStore from 'expo-secure-store';
import {
  User,
  PencilSimple,
  SignOut,
  Info,
  FileText,
  CreditCard,
  Question,
  CaretRight,
  Heart,
  Compass,
  BookOpenText,
  MapPin,
  Trash,
} from 'phosphor-react-native';
import { colors } from '../../constants/colors';
import { spacing, borderRadius } from '../../constants/spacing';
import {
  Service,
  BlogPost,
  fetchUserFavorites,
  fetchArticles,
  fetchBlogs,
  removeFavorite,
  getAuthToken,
} from '../../mock/data';

interface UserData {
  username?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
}

interface ProfileScreenProps {
  onAuthenticate?: () => void;
}

interface SavedTourItem {
  favoriteId: string;
  service: Service;
}

interface SavedBlogItem {
  favoriteId: string;
  blog: BlogPost;
}

type SavedTab = 'tours' | 'blogs';

export default function ProfileScreen({ onAuthenticate }: ProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  const [savedTab, setSavedTab] = useState<SavedTab>('tours');
  const [savedTours, setSavedTours] = useState<SavedTourItem[]>([]);
  const [savedBlogs, setSavedBlogs] = useState<SavedBlogItem[]>([]);
  const [isFavoritesLoading, setIsFavoritesLoading] = useState<boolean>(false);

  const INFO_LINKS = [
    {
      label: 'About Us',
      icon: Info,
      onPress: () => navigation.navigate('AboutUs' as never),
    },
    {
      label: 'Terms & Conditions',
      icon: FileText,
      onPress: () =>
        navigation.navigate(
          'Policy' as never,
          {
            slug: 'terms-and-conditions',
            fallbackTitle: 'Terms & Conditions',
          } as never
        ),
    },
    {
      label: 'Payment Policy',
      icon: CreditCard,
      onPress: () =>
        navigation.navigate(
          'Policy' as never,
          {
            slug: 'Payment-and-Cancellation-Policy',
            fallbackTitle: 'Payment Policy',
          } as never
        ),
    },
    {
      label: 'FAQs',
      icon: Question,
      onPress: () =>
        navigation.navigate(
          'Policy' as never,
          {
            slug: 'faq',
            fallbackTitle: 'FAQs',
          } as never
        ),
    },
  ];

  // Load user session and bookmarked tours/blogs whenever Profile gains focus
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;

      const loadProfileAndFavorites = async () => {
        try {
          const savedUser =
            Platform.OS === 'web'
              ? localStorage.getItem('userData')
              : await SecureStore.getItemAsync('userData');

          const parsedUser: UserData | null = savedUser ? JSON.parse(savedUser) : null;
          if (isMounted) {
            setUser(parsedUser);
          }

          const token = await getAuthToken();
          const hasSession = Boolean(token || parsedUser);
          
          if (!hasSession) {
            if (isMounted) {
              setIsLoggedIn(false);
              setSavedTours([]);
              setSavedBlogs([]);
            }
            return;
          }

          if (isMounted) {
            setIsLoggedIn(true);
            setIsFavoritesLoading(true);
          }

          const [favs, allArticles, allBlogs] = await Promise.all([
            fetchUserFavorites(),
            fetchArticles({ page: 1, limit: 100 }),
            fetchBlogs(1, 100),
          ]);

          if (!isMounted) return;

          const articleMap = new Map<string, Service>();
          allArticles.forEach((a) => articleMap.set(String(a.id), a));

          const blogMap = new Map<string, BlogPost>();
          allBlogs.forEach((b) => blogMap.set(String(b.id), b));

          const matchedTours: SavedTourItem[] = [];
          const matchedBlogs: SavedBlogItem[] = [];

          favs.forEach((fav) => {
            if (fav.articleId) {
              const service = articleMap.get(String(fav.articleId));
              if (service) {
                matchedTours.push({ favoriteId: fav.id, service });
              }
            }
            if (fav.blogId) {
              const blog = blogMap.get(String(fav.blogId));
              if (blog) {
                matchedBlogs.push({ favoriteId: fav.id, blog });
              }
            }
          });

          setSavedTours(matchedTours);
          setSavedBlogs(matchedBlogs);
        } catch (e) {
          console.error('Error loading profile/favorites:', e);
        } finally {
          if (isMounted) {
            setIsFavoritesLoading(false);
          }
        }
      };

      loadProfileAndFavorites();
      return () => {
        isMounted = false;
      };
    }, [])
  );

  // Optimistic removal from Saved Bookmarks card
  const handleRemoveSavedTour = async (favoriteId: string) => {
    const prev = savedTours;
    setSavedTours((current) => current.filter((item) => item.favoriteId !== favoriteId));
    const ok = await removeFavorite(favoriteId);
    if (!ok) {
      setSavedTours(prev);
    }
  };

  const handleRemoveSavedBlog = async (favoriteId: string) => {
    const prev = savedBlogs;
    setSavedBlogs((current) => current.filter((item) => item.favoriteId !== favoriteId));
    const ok = await removeFavorite(favoriteId);
    if (!ok) {
      setSavedBlogs(prev);
    }
  };

  const handleOpenTour = (service: Service) => {
    const params = { slug: service.slug };
    const state = navigation?.getState?.();
    if (state?.routeNames?.includes('BookingDetails')) {
      navigation.navigate('BookingDetails', params);
      return;
    }
    const parentNav = navigation?.getParent?.();
    if (parentNav) {
      parentNav.navigate('Explore', {
        screen: 'BookingDetails',
        params,
      });
      return;
    }
    navigation.navigate('Explore', {
      screen: 'BookingDetails',
      params,
    });
  };

  const handleOpenBlog = (blog: BlogPost) => {
    const params = { slug: blog.slug };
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
    navigation.navigate('Blogs', {
      screen: 'BlogDetails',
      params,
    });
  };

  // ✅ SAFE SYNCED CROSS-PLATFORM SIGN-OUT FLOW
  const handleSignOut = async () => {
    try {
      if (Platform.OS === 'web') {
        localStorage.removeItem('userToken');
        localStorage.removeItem('userData');
      } else {
        await SecureStore.deleteItemAsync('userToken');
        await SecureStore.deleteItemAsync('userData');
      }

      // 1. Flip authentication state condition in the MainTabs container layout
      if (onAuthenticate) {
        onAuthenticate();
      }

      // 2. ✅ REDIRECTION EMBED: Bounce the guest traveler back to the interactive Explore list feed instantly
      navigation.navigate('Explore' as never);
    } catch (err) {
      console.error('Secure data cache elimination transaction failed:', err);
    }
  };

  const totalSavedCount = savedTours.length + savedBlogs.length;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        {/* Dynamic Profile Header */}
        <View style={styles.header}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              {user?.avatarUrl ? (
                <Image
                  source={{ uri: user.avatarUrl }}
                  style={styles.profileImage}
                  onError={() => {
                    if (user) setUser({ ...user, avatarUrl: undefined });
                  }}
                />
              ) : (
                <User size={48} color={colors.background} weight="bold" />
              )}
            </View>
            <TouchableOpacity style={styles.editButton}>
              <PencilSimple size={16} color={colors.background} weight="bold" />
            </TouchableOpacity>
          </View>

          <Text style={styles.name}>
            {user?.firstName && user?.lastName
              ? `${user.firstName} ${user.lastName}`
              : user?.username || 'Traveler'}
          </Text>

          <Text style={styles.email}>{user?.email || 'Sign in to access your profile'}</Text>
        </View>

        {/* Bookmarked Tours & Blogs Card (Logged-in users only) */}
        {isLoggedIn && (
          <View style={styles.section}>
            <View style={styles.savedCard}>
              <View style={styles.savedCardHeader}>
                <View style={styles.savedHeaderLeft}>
                  <View style={styles.heartIconCircle}>
                    <Heart size={18} color="#EF4444" weight="fill" />
                  </View>
                  <Text style={styles.savedCardTitle}>Saved Bookmarks</Text>
                </View>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{totalSavedCount}</Text>
                </View>
              </View>

              {/* Tours / Blogs Segmented Tabs */}
              <View style={styles.savedTabBar}>
                <TouchableOpacity
                  style={[styles.savedTabBtn, savedTab === 'tours' && styles.savedTabBtnActive]}
                  onPress={() => setSavedTab('tours')}
                  activeOpacity={0.8}
                >
                  <Compass
                    size={16}
                    color={savedTab === 'tours' ? colors.primary : colors.gray}
                    weight={savedTab === 'tours' ? 'fill' : 'bold'}
                  />
                  <Text
                    style={[
                      styles.savedTabText,
                      savedTab === 'tours' && styles.savedTabTextActive,
                    ]}
                  >
                    Tours ({savedTours.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.savedTabBtn, savedTab === 'blogs' && styles.savedTabBtnActive]}
                  onPress={() => setSavedTab('blogs')}
                  activeOpacity={0.8}
                >
                  <BookOpenText
                    size={16}
                    color={savedTab === 'blogs' ? colors.primary : colors.gray}
                    weight={savedTab === 'blogs' ? 'fill' : 'bold'}
                  />
                  <Text
                    style={[
                      styles.savedTabText,
                      savedTab === 'blogs' && styles.savedTabTextActive,
                    ]}
                  >
                    Blogs ({savedBlogs.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {isFavoritesLoading ? (
                <View style={styles.savedLoaderBox}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.savedEmptyText}>Loading your bookmarks...</Text>
                </View>
              ) : savedTab === 'tours' ? (
                savedTours.length > 0 ? (
                  <View style={styles.savedList}>
                    {savedTours.map((item, idx) => {
                      const isLast = idx === savedTours.length - 1;
                      return (
                        <TouchableOpacity
                          key={item.favoriteId}
                          style={[styles.savedItemRow, !isLast && styles.savedItemBorder]}
                          activeOpacity={0.75}
                          onPress={() => handleOpenTour(item.service)}
                        >
                          {item.service.image ? (
                            <Image
                              source={{ uri: item.service.image }}
                              style={styles.savedThumb}
                            />
                          ) : (
                            <View style={[styles.savedThumb, styles.savedThumbFallback]}>
                              <Compass size={20} color={colors.gray} weight="bold" />
                            </View>
                          )}

                          <View style={styles.savedItemInfo}>
                            <Text style={styles.savedItemTitle} numberOfLines={1}>
                              {item.service.title}
                            </Text>
                            {!!item.service.location && (
                              <View style={styles.savedMetaRow}>
                                <MapPin size={12} color={colors.gray} weight="bold" />
                                <Text style={styles.savedMetaText} numberOfLines={1}>
                                  {item.service.location}
                                </Text>
                              </View>
                            )}
                            {!!item.service.price && (
                              <Text style={styles.savedPriceText}>{item.service.price}</Text>
                            )}
                          </View>

                          <TouchableOpacity
                            style={styles.removeFavButton}
                            onPress={(e) => {
                              e.stopPropagation?.();
                              handleRemoveSavedTour(item.favoriteId);
                            }}
                            accessibilityLabel="Remove tour from bookmarks"
                          >
                            <Trash size={17} color={colors.error} weight="bold" />
                          </TouchableOpacity>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <View style={styles.savedEmptyBox}>
                    <Compass size={26} color={colors.gray} weight="duotone" />
                    <Text style={styles.savedEmptyTitle}>No Saved Tours Yet</Text>
                    <Text style={styles.savedEmptyText}>
                      Tap the heart icon on any tour to bookmark it here.
                    </Text>
                  </View>
                )
              ) : savedBlogs.length > 0 ? (
                <View style={styles.savedList}>
                  {savedBlogs.map((item, idx) => {
                    const isLast = idx === savedBlogs.length - 1;
                    return (
                      <TouchableOpacity
                        key={item.favoriteId}
                        style={[styles.savedItemRow, !isLast && styles.savedItemBorder]}
                        activeOpacity={0.75}
                        onPress={() => handleOpenBlog(item.blog)}
                      >
                        {item.blog.image ? (
                          <Image source={{ uri: item.blog.image }} style={styles.savedThumb} />
                        ) : (
                          <View style={[styles.savedThumb, styles.savedThumbFallback]}>
                            <BookOpenText size={20} color={colors.gray} weight="bold" />
                          </View>
                        )}

                        <View style={styles.savedItemInfo}>
                          <Text style={styles.savedItemTitle} numberOfLines={2}>
                            {item.blog.title}
                          </Text>
                          {!!item.blog.publishedAt && (
                            <Text style={styles.savedMetaText}>
                              {new Date(item.blog.publishedAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </Text>
                          )}
                        </View>

                        <TouchableOpacity
                          style={styles.removeFavButton}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            handleRemoveSavedBlog(item.favoriteId);
                          }}
                          accessibilityLabel="Remove blog from bookmarks"
                        >
                          <Trash size={17} color={colors.error} weight="bold" />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.savedEmptyBox}>
                  <BookOpenText size={26} color={colors.gray} weight="duotone" />
                  <Text style={styles.savedEmptyTitle}>No Saved Blogs Yet</Text>
                  <Text style={styles.savedEmptyText}>
                    Tap the heart icon on any travel story to save it here.
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Functional Logout Row */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.logoutButton} onPress={handleSignOut}>
            <SignOut size={20} color={colors.error} weight="bold" />
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* Information & Legal Links Card */}
        <View style={styles.section}>
          <View style={styles.infoCard}>
            {INFO_LINKS.map((item, index) => {
              const IconComponent = item.icon;
              const isLast = index === INFO_LINKS.length - 1;
              return (
                <TouchableOpacity
                  key={item.label}
                  style={[styles.infoRow, !isLast && styles.infoRowBorder]}
                  onPress={item.onPress}
                  activeOpacity={0.7}
                >
                  <View style={styles.infoRowLeft}>
                    <IconComponent size={20} color={colors.primary} weight="bold" />
                    <Text style={styles.infoRowText}>{item.label}</Text>
                  </View>
                  <CaretRight size={18} color={colors.gray} weight="bold" />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundGray,
  },
  header: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGray,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: spacing.md,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  editButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: colors.background,
  },
  name: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  email: {
    fontSize: 14,
    color: colors.gray,
    marginBottom: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
  },

  // Saved Bookmarks Card Styles
  savedCard: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.lightGray,
    padding: spacing.md,
  },
  savedCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  savedHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heartIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.dark,
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  countBadgeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.dark,
  },
  savedTabBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: borderRadius.sm,
    padding: 3,
    gap: 4,
    marginBottom: spacing.sm,
  },
  savedTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: borderRadius.sm,
    gap: 6,
  },
  savedTabBtnActive: {
    backgroundColor: colors.background,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 3,
      },
      android: { elevation: 1 },
      web: { boxShadow: '0px 1px 4px rgba(0,0,0,0.08)' },
    }),
  },
  savedTabText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.gray,
  },
  savedTabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  savedLoaderBox: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: 8,
  },
  savedList: {
    marginTop: 2,
  },
  savedItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  savedItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGray,
  },
  savedThumb: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.lightGray,
  },
  savedThumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedItemInfo: {
    flex: 1,
    gap: 2,
  },
  savedItemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.dark,
  },
  savedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  savedMetaText: {
    fontSize: 12,
    color: colors.gray,
  },
  savedPriceText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 1,
  },
  removeFavButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedEmptyBox: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: 4,
  },
  savedEmptyTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.dark,
    marginTop: 4,
  },
  savedEmptyText: {
    fontSize: 13,
    color: colors.gray,
    textAlign: 'center',
  },

  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.error,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.error,
  },
  infoCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.lightGray,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  infoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGray,
  },
  infoRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  infoRowText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.dark,
  },
});
