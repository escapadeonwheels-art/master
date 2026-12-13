import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { CalendarBlank, ArrowRight } from 'phosphor-react-native';

import AppHeader from '../../components/headers/AppHeader';
import FadeInView from '../../components/animations/FadeInView';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { BlogPost, fetchBlogs } from '../../mock/data';

export default function BlogListScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [windowWidth, setWindowWidth] = useState(Dimensions.get('window').width);

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setWindowWidth(window.width);
    });
    return () => subscription.remove();
  }, []);

  const isLargeScreen = windowWidth >= 768;
  const numColumns = isLargeScreen ? (windowWidth >= 1200 ? 3 : 2) : 1;

  useEffect(() => {
    fetchBlogs(1, 20).then((data) => {
      setBlogs(data);
      setIsLoading(false);
    });
  }, []);

  const renderBlogCard = useCallback(
    ({ item }: { item: BlogPost }) => (
      <View style={isLargeScreen ? styles.gridCardWrapper : styles.singleCardWrapper}>
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.85}
          onPress={() =>
            navigation.navigate('BlogDetails', {
              slug: item.slug,
              blog: item,
            })
          }
        >
          {item.image ? (
            <Image source={{ uri: item.image }} style={styles.cardImage} resizeMode="cover" />
          ) : null}
          <View style={styles.cardBody}>
            {item.publishedAt ? (
              <View style={styles.dateRow}>
                <CalendarBlank size={14} color={colors.gray} />
                <Text style={styles.dateText}>
                  {new Date(item.publishedAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Text>
              </View>
            ) : null}

            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.title}
            </Text>

            {item.summary ? (
              <Text style={styles.cardSummary} numberOfLines={3}>
                {item.summary}
              </Text>
            ) : null}

            <View style={styles.readMoreRow}>
              <Text style={styles.readMoreText}>Read Story</Text>
              <ArrowRight size={16} color={colors.primary} weight="bold" />
            </View>
          </View>
        </TouchableOpacity>
      </View>
    ),
    [isLargeScreen, navigation]
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <AppHeader notificationCount={0} />

      <View style={styles.mainLayoutLimiter}>
        <View style={styles.header}>
          <FadeInView delay={100} duration={700}>
            <Text style={styles.heroHeading}>Travel Stories & Guides</Text>
            <Text style={styles.heroSubtext}>
              Inspiration, itineraries, and tips from the road
            </Text>
          </FadeInView>
        </View>

        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.statusText}>Loading travel blogs...</Text>
          </View>
        ) : blogs.length > 0 ? (
          <FlatList
            key={`blog-cols-${numColumns}`}
            data={blogs}
            keyExtractor={(item) => item.id}
            renderItem={renderBlogCard}
            numColumns={numColumns}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          />
        ) : (
          <View style={styles.centerState}>
            <Text style={styles.statusText}>No blog posts published yet.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  mainLayoutLimiter: { flex: 1, width: '100%', maxWidth: 1200, alignSelf: 'center' },
  header: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, paddingTop: spacing.xs },
  heroHeading: { fontSize: 24, fontFamily: typography.bold, color: colors.dark },
  heroSubtext: { fontSize: 14, color: colors.gray, marginTop: 4 },
  listContent: { paddingHorizontal: spacing.sm, paddingBottom: 24 },
  singleCardWrapper: { paddingHorizontal: spacing.xs, marginBottom: spacing.md, width: '100%' },
  gridCardWrapper: { padding: spacing.xs, flex: 1 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.lightGray,
    overflow: 'hidden',
  },
  cardImage: { width: '100%', height: 200, backgroundColor: colors.backgroundGray },
  cardBody: { padding: 14 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  dateText: { fontSize: 12, color: colors.gray },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.dark, marginBottom: 6 },
  cardSummary: { fontSize: 14, lineHeight: 20, color: colors.gray, marginBottom: 12 },
  readMoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  readMoreText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  statusText: { fontSize: 14, color: colors.gray, marginTop: spacing.md },
});