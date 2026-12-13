import { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, MapPin, ArrowUpRight } from 'phosphor-react-native';
import { colors } from '../../constants/colors';
import { BlogPost, fetchBlogBySlug } from '../../mock/data';

export default function BlogDetailsScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const routeBlog: BlogPost | undefined = route?.params?.blog;
  const routeSlug: string | undefined = route?.params?.slug;

  const [blog, setBlog] = useState<BlogPost | null>(routeBlog || null);
  const [isLoading, setIsLoading] = useState(!routeBlog);
  const [windowWidth, setWindowWidth] = useState(Dimensions.get('window').width);

  useEffect(() => {
    const sub = Dimensions.addEventListener('change', ({ window }) => setWindowWidth(window.width));
    return () => sub.remove();
  }, []);

  const isDesktopViewport = Platform.OS === 'web' && windowWidth >= 1024;

  useEffect(() => {
    if (!routeBlog && routeSlug) {
      setIsLoading(true);
      fetchBlogBySlug(routeSlug).then((fetched) => {
        setBlog(fetched);
        setIsLoading(false);
      });
    }
  }, [routeBlog, routeSlug]);

  const renderJsonToNative = (nodes: any[]) => {
    if (!Array.isArray(nodes) || nodes.length === 0) return null;

    const renderInlineText = (children: any[]) =>
      children?.map((child, idx) => (
        <Text
          key={idx}
          style={[
            child.bold && { fontWeight: 'bold' as const },
            child.italic && { fontStyle: 'italic' as const },
            child.underline && { textDecorationLine: 'underline' as const },
          ]}
        >
          {child.text}
        </Text>
      ));

    return nodes.map((node, index) => {
      if (node.type === 'heading' || node.type === 'paragraph') {
        const hasContent = node.children?.some((c: any) => c.text?.trim());
        if (!hasContent) return null;
        return node.type === 'heading' ? (
          <Text key={index} style={styles.nativeH3}>
            {renderInlineText(node.children)}
          </Text>
        ) : (
          <Text key={index} style={styles.nativeParagraph}>
            {renderInlineText(node.children)}
          </Text>
        );
      }

      if (node.type === 'list') {
        return (
          <View key={index} style={styles.listContainer}>
            {node.children?.map((listItem: any, itemIdx: number) => (
              <View key={itemIdx} style={styles.listItemRow}>
                <Text style={styles.bulletPoint}>
                  {node.format === 'ordered' ? `${itemIdx + 1}. ` : '• '}
                </Text>
                <Text style={styles.listItemText}>{renderInlineText(listItem.children)}</Text>
              </View>
            ))}
          </View>
        );
      }
      return null;
    });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation?.goBack()}>
          <ArrowLeft size={24} color={colors.dark} weight="bold" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Travel Blog</Text>
        <View style={styles.spacer} />
      </View>

      {isLoading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !blog ? (
        <View style={styles.loaderContainer}>
          <Text style={styles.loadingText}>Blog post not found.</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContainer,
            isDesktopViewport && { maxWidth: 900, width: '100%', alignSelf: 'center' },
          ]}
        >
          {blog.image ? (
            <View style={styles.imageWrapper}>
              <Image
                source={{ uri: blog.image }}
                style={[styles.coverImage, isDesktopViewport && { height: 420 }]}
                resizeMode="cover"
              />
            </View>
          ) : null}

          <View style={styles.articleBody}>
            <Text style={styles.title}>{blog.title}</Text>
            {renderJsonToNative(blog.content)}

            {blog.relatedArticles && blog.relatedArticles.length > 0 && (
              <View style={styles.relatedSection}>
                <Text style={styles.relatedHeading}>Featured Tours in This Story</Text>
                {blog.relatedArticles.map((tour) => (
                  <TouchableOpacity
                    key={tour.id}
                    style={styles.tourCard}
                    onPress={() => navigation.navigate('BookingDetails', { slug: tour.slug })}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tourTitle}>{tour.title}</Text>
                      {tour.location ? (
                        <View style={styles.tourLocationRow}>
                          <MapPin size={14} color={colors.gray} />
                          <Text style={styles.tourLocation}>{tour.location}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.tourRight}>
                      {tour.price ? <Text style={styles.tourPrice}>{tour.price}</Text> : null}
                      <ArrowUpRight size={18} color={colors.primary} weight="bold" />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGray,
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '600', color: colors.dark },
  spacer: { width: 32 },
  scrollContainer: { paddingBottom: 40 },
  imageWrapper: { paddingHorizontal: 16, marginTop: 16 },
  coverImage: { width: '100%', height: 230, borderRadius: 12, backgroundColor: '#f8f9fa' },
  articleBody: { padding: 16 },
  title: { fontSize: 26, fontWeight: '800', color: colors.dark, marginBottom: 16 },
  nativeH3: { fontSize: 20, fontWeight: 'bold', marginVertical: 12, color: colors.dark },
  nativeParagraph: { fontSize: 16, lineHeight: 25, color: colors.dark, marginBottom: 14 },
  listContainer: { marginVertical: 8, paddingLeft: 8 },
  listItemRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  bulletPoint: { fontSize: 16, marginRight: 6, color: colors.dark },
  listItemText: { fontSize: 16, lineHeight: 22, color: colors.dark, flex: 1 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  loadingText: { fontSize: 15, color: colors.gray },
  relatedSection: {
    marginTop: 28,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.lightGray,
  },
  relatedHeading: { fontSize: 18, fontWeight: '700', color: colors.dark, marginBottom: 12 },
  tourCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.backgroundGray,
    borderWidth: 1,
    borderColor: colors.lightGray,
    marginBottom: 10,
  },
  tourTitle: { fontSize: 15, fontWeight: '700', color: colors.dark },
  tourLocationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  tourLocation: { fontSize: 13, color: colors.gray },
  tourRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tourPrice: { fontSize: 14, fontWeight: '700', color: colors.primary },
});