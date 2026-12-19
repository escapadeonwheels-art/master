import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  ArrowLeft,
  Compass,
  MapPin,
  EnvelopeSimple,
  Phone,
  CheckCircle,
  UsersThree,
} from 'phosphor-react-native';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { AboutUsData, fetchAboutUs, StrapiRichTextContentNode } from '../../mock/data';

// Extracts plain text from either a plain string or Strapi rich-text blocks array (`biodata`)
const extractFounderBioText = (rawBio: any): string => {
  if (!rawBio) return '';
  if (typeof rawBio === 'string') return rawBio.trim();
  if (Array.isArray(rawBio)) {
    const paragraphs: string[] = [];
    for (const node of rawBio) {
      if (!node || typeof node !== 'object') continue;
      const chunks: string[] = [];
      const walk = (children: any[]) => {
        for (const child of children) {
          if (!child || typeof child !== 'object') continue;
          if (typeof child.text === 'string') {
            chunks.push(child.text);
          }
          if (Array.isArray(child.children)) {
            walk(child.children);
          }
        }
      };
      if (Array.isArray(node.children)) {
        walk(node.children);
      }
      const line = chunks.join('').trim();
      if (line) paragraphs.push(line);
    }
    return paragraphs.join('\n\n');
  }
  return '';
};

export default function AboutUsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const [data, setData] = useState<AboutUsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAboutUs().then((res) => {
      if (active) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const getInitials = (name: string) => {
    const parts = name.replace(/\(.*?\)/g, '').trim().split(/\s+/);
    if (parts.length === 0) return 'F';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const renderModernBlocks = (content: StrapiRichTextContentNode[] | string) => {
    if (typeof content === 'string') {
      return <Text style={styles.bodyText}>{content}</Text>;
    }

    return content.map((block, index) => {
      if (block.type === 'heading') {
        const text = block.children.map((c) => c.text).join('');
        return (
          <View key={index} style={styles.headingWrapper}>
            <View style={styles.headingAccentBar} />
            <Text style={styles.sectionHeading}>{text}</Text>
          </View>
        );
      }

      if (block.type === 'list') {
        return (
          <View key={index} style={styles.highlightsGrid}>
            {block.children.map((item, i) => {
              const text = item.children.map((c) => c.text).join('');
              return (
                <View key={i} style={[styles.highlightChip, isDesktop && styles.highlightChipDesktop]}>
                  <CheckCircle size={18} color={colors.primary} weight="fill" />
                  <Text style={styles.highlightChipText}>{text}</Text>
                </View>
              );
            })}
          </View>
        );
      }

      const paragraphText = block.children.map((c) => c.text).join('').trim();
      if (!paragraphText) return null;

      if (paragraphText.startsWith('Address:')) {
        return (
          <View key={index} style={styles.contactRow}>
            <MapPin size={18} color={colors.primary} weight="bold" />
            <Text style={styles.contactText}>{paragraphText.replace('Address:', '').trim()}</Text>
          </View>
        );
      }
      if (paragraphText.startsWith('Email:')) {
        return (
          <View key={index} style={styles.contactRow}>
            <EnvelopeSimple size={18} color={colors.primary} weight="bold" />
            <Text style={styles.contactText}>{paragraphText.replace('Email:', '').trim()}</Text>
          </View>
        );
      }
      if (paragraphText.startsWith('Phone:')) {
        return (
          <View key={index} style={styles.contactRow}>
            <Phone size={18} color={colors.primary} weight="bold" />
            <Text style={styles.contactText}>{paragraphText.replace('Phone:', '').trim()}</Text>
          </View>
        );
      }
      if (paragraphText === 'Reach Us') {
        return (
          <View key={index} style={styles.headingWrapper}>
            <View style={styles.headingAccentBar} />
            <Text style={styles.sectionHeading}>Reach Us</Text>
          </View>
        );
      }

      return (
        <Text key={index} style={styles.bodyText}>
          {paragraphText}
        </Text>
      );
    });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <ArrowLeft size={20} color={colors.dark} weight="bold" />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>About Us</Text>
          <View style={{ width: 36 }} />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !data ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Unable to load About Us details.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 36 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.maxWidthContainer}>
            <View style={styles.heroBanner}>
              <View style={styles.heroBadge}>
                <Compass size={14} color={colors.primary} weight="bold" />
                <Text style={styles.heroBadgeText}>OUR STORY & MISSION</Text>
              </View>
              <Text style={[styles.heroTitle, isDesktop && styles.heroTitleDesktop]}>
                {data.heroTitle || 'Escapade on Wheels'}
              </Text>
              <Text style={styles.heroSubtitle}>
                Curating unforgettable road trips, offbeat journeys, and hassle-free travel experiences.
              </Text>
            </View>

            {data.photos && data.photos.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.galleryScroll}
                contentContainerStyle={{ gap: spacing.md }}
              >
                {data.photos.map((uri, idx) => (
                  <Image key={idx} source={{ uri }} style={styles.galleryImage} />
                ))}
              </ScrollView>
            )}

            <View style={[styles.storyCard, isDesktop && styles.storyCardDesktop]}>
              {renderModernBlocks(data.story)}
            </View>

            {data.founders.length > 0 && (
              <View style={styles.foundersSection}>
                <View style={styles.foundersHeaderRow}>
                  <UsersThree size={22} color={colors.primary} weight="bold" />
                  <Text style={styles.foundersHeader}>Meet the Founders</Text>
                </View>

                <View style={[styles.foundersGrid, isDesktop && styles.foundersGridDesktop]}>
                  {data.founders.map((founder: any) => {
                    const founderLine = extractFounderBioText(
                      founder.biodata || founder.bio
                    );
                    const primaryAvatar =
                      founder.avatar || (founder.photos && founder.photos[0]) || '';

                    return (
                      <View
                        key={founder.id}
                        style={[styles.founderCard, isDesktop && styles.founderCardDesktop]}
                      >
                        <View style={styles.founderHeaderRow}>
                          {primaryAvatar ? (
                            <Image source={{ uri: primaryAvatar }} style={styles.avatarImage} />
                          ) : (
                            <View style={styles.initialsCircle}>
                              <Text style={styles.initialsText}>{getInitials(founder.name)}</Text>
                            </View>
                          )}

                          <View style={{ flex: 1 }}>
                            <Text style={styles.founderName}>{founder.name}</Text>
                            {!!founder.role && (
                              <View style={styles.rolePill}>
                                <Text style={styles.founderRole}>{founder.role}</Text>
                              </View>
                            )}
                          </View>
                        </View>

                        {!!founderLine && (
                          <View style={styles.founderBioContainer}>
                            <Text style={styles.founderBio}>{founderLine}</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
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
    maxWidth: 960,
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
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 14, color: colors.gray },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    alignItems: 'center',
  },
  maxWidthContainer: {
    width: '100%',
    maxWidth: 960,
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
  heroTitle: {
    fontSize: 24,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginBottom: 6,
  },
  heroTitleDesktop: {
    fontSize: 30,
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#64748B',
    fontFamily: typography.regular,
  },
  galleryScroll: {
    marginBottom: spacing.lg,
  },
  galleryImage: {
    width: 280,
    height: 190,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
  },
  storyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  storyCardDesktop: {
    padding: spacing.xl,
  },
  headingWrapper: {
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
    fontSize: 18,
    fontFamily: typography.bold,
    color: '#0F172A',
    flex: 1,
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 24,
    color: '#334155',
    marginBottom: spacing.md,
    fontFamily: typography.regular,
  },
  highlightsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: spacing.md,
  },
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    width: '100%',
  },
  highlightChipDesktop: {
    width: '48.8%',
  },
  highlightChipText: {
    fontSize: 14,
    fontFamily: typography.bold,
    color: '#1E293B',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
    marginBottom: 8,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  contactText: {
    fontSize: 14,
    color: '#1E293B',
    fontFamily: typography.medium,
    flex: 1,
  },
  foundersSection: {
    marginBottom: spacing.md,
  },
  foundersHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.md,
  },
  foundersHeader: {
    fontSize: 20,
    fontFamily: typography.bold,
    color: '#0F172A',
  },
  foundersGrid: {
    gap: spacing.md,
  },
  foundersGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  founderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  founderCardDesktop: {
    width: '48.8%',
  },
  founderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E2E8F0',
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  initialsCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFF1F2',
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: 18,
    fontFamily: typography.bold,
    color: colors.primary,
  },
  founderName: {
    fontSize: 17,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginBottom: 4,
  },
  rolePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  founderRole: {
    fontSize: 12,
    fontFamily: typography.bold,
    color: colors.primary,
  },
  founderBioContainer: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  founderBio: {
    fontSize: 14,
    lineHeight: 22,
    color: '#475569',
    fontFamily: typography.regular,
  },
});
