import { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import {
  ArrowLeft,
  ShieldCheck,
  CalendarBlank,
  MagnifyingGlass,
  XCircle,
} from 'phosphor-react-native';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { PolicyPageData, fetchPolicyBySlug, StrapiRichTextContentNode } from '../../mock/data';

type PolicyRouteParams = {
  Policy: { slug: string; fallbackTitle?: string };
};

interface PolicySection {
  id: string;
  heading?: StrapiRichTextContentNode;
  blocks: StrapiRichTextContentNode[];
  searchableText: string;
}

const extractBlockPlainText = (node: any): string => {
  if (!node || typeof node !== 'object') return '';
  if (typeof node.text === 'string') return node.text;
  if (Array.isArray(node.children)) {
    return node.children.map(extractBlockPlainText).join(' ');
  }
  return '';
};

export default function PolicyScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const route = useRoute<RouteProp<PolicyRouteParams, 'Policy'>>();
  const { slug, fallbackTitle } = route.params;

  const [policy, setPolicy] = useState<PolicyPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSearchQuery('');
    fetchPolicyBySlug(slug).then((res) => {
      if (active) {
        setPolicy(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [slug]);

  // Group Strapi content blocks into logical sections (Heading + following paragraphs/lists)
  const sections = useMemo<PolicySection[]>(() => {
    if (!policy?.content) return [];

    if (typeof policy.content === 'string') {
      return policy.content
        .split(/\n\s*\n/)
        .map((chunk) => chunk.trim())
        .filter(Boolean)
        .map((chunk, idx) => ({
          id: `sec-str-${idx}`,
          blocks: [
            {
              type: 'paragraph',
              children: [{ type: 'text', text: chunk }],
            } as unknown as StrapiRichTextContentNode,
          ],
          searchableText: chunk.toLowerCase(),
        }));
    }

    if (!Array.isArray(policy.content)) return [];

    const grouped: PolicySection[] = [];
    let current: PolicySection | null = null;

    policy.content.forEach((block, idx) => {
      const text = extractBlockPlainText(block).trim();
      if (!text) return;

      if (block.type === 'heading') {
        if (current) {
          grouped.push(current);
        }
        current = {
          id: `sec-${idx}`,
          heading: block,
          blocks: [],
          searchableText: text.toLowerCase(),
        };
      } else {
        if (!current) {
          current = {
            id: `sec-${idx}`,
            blocks: [],
            searchableText: '',
          };
        }
        current.blocks.push(block);
        current.searchableText = `${current.searchableText} ${text.toLowerCase()}`.trim();
      }
    });

    if (current) {
      grouped.push(current);
    }

    return grouped;
  }, [policy?.content]);

  const searchTerms = useMemo(() => {
    return searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
  }, [searchQuery]);

  // Filter sections so only relevant sections containing all search words remain on screen
  const filteredSections = useMemo(() => {
    if (searchTerms.length === 0) return sections;
    return sections.filter((section) =>
      searchTerms.every((term) => section.searchableText.includes(term))
    );
  }, [sections, searchTerms]);

  // Highlights matched search words inline with a soft amber pill
  const renderHighlightedText = (text: string, baseStyle?: any) => {
    if (!text) return null;
    if (searchTerms.length === 0) {
      return <Text style={baseStyle}>{text}</Text>;
    }

    const escapedTerms = searchTerms
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .sort((a, b) => b.length - a.length);
    const regex = new RegExp(`(${escapedTerms.join('|')})`, 'gi');
    const parts = text.split(regex);

    return (
      <Text style={baseStyle}>
        {parts.map((part, idx) => {
          const isMatch = searchTerms.includes(part.toLowerCase());
          if (isMatch) {
            return (
              <Text key={idx} style={styles.highlightedMatch}>
                {part}
              </Text>
            );
          }
          return <Text key={idx}>{part}</Text>;
        })}
      </Text>
    );
  };

  const renderSectionBlocks = (section: PolicySection) => {
    return (
      <View key={section.id} style={styles.sectionBlock}>
        {section.heading && (
          <View style={styles.headingWrapper}>
            <View style={styles.headingDot} />
            <Text style={styles.sectionHeading}>
              {renderHighlightedText(
                section.heading.children.map((c) => c.text).join('')
              )}
            </Text>
          </View>
        )}

        {section.blocks.map((block, index) => {
          if (block.type === 'list') {
            return (
              <View key={index} style={styles.listContainer}>
                {block.children.map((item, i) => (
                  <View key={i} style={styles.bulletRow}>
                    <View style={styles.bulletDot} />
                    <Text style={styles.bulletText}>
                      {renderHighlightedText(
                        item.children.map((c) => c.text).join('')
                      )}
                    </Text>
                  </View>
                ))}
              </View>
            );
          }

          const text = block.children.map((c) => c.text).join('').trim();
          if (!text) return null;

          return (
            <Text key={index} style={styles.bodyText}>
              {renderHighlightedText(text)}
            </Text>
          );
        })}
      </View>
    );
  };

  const displayTitle = policy?.title || fallbackTitle || 'Information';
  const isFaqPage =
    slug.toLowerCase().includes('faq') || displayTitle.toLowerCase().includes('faq');

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <ArrowLeft size={20} color={colors.dark} weight="bold" />
          </TouchableOpacity>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            {displayTitle}
          </Text>
          <View style={{ width: 36 }} />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !policy ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Content not available right now.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 36 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.maxWidthContainer}>
            {/* Header Card with Title, Updated Badge, and Search Bar */}
            <View style={styles.headerCard}>
              <View style={styles.badgeRow}>
                <View style={styles.docBadge}>
                  <ShieldCheck size={14} color={colors.primary} weight="bold" />
                  <Text style={styles.docBadgeText}>OFFICIAL POLICY & GUIDE</Text>
                </View>

                {!!policy.lastUpdated && (
                  <View style={styles.datePill}>
                    <CalendarBlank size={13} color="#64748B" weight="bold" />
                    <Text style={styles.updatedText}>Updated {policy.lastUpdated}</Text>
                  </View>
                )}
              </View>

              <View style={[styles.titleSearchRow, isDesktop && styles.titleSearchRowDesktop]}>
                <Text style={[styles.pageTitle, isDesktop && styles.pageTitleDesktop]}>
                  {displayTitle}
                </Text>

                <View style={[styles.searchWrapper, isDesktop && styles.searchWrapperDesktop]}>
                  <View style={styles.searchInputBox}>
                    <MagnifyingGlass size={17} color="#64748B" weight="bold" />
                    <TextInput
                      style={styles.searchInput}
                      placeholder={
                        isFaqPage
                          ? 'Search questions, refunds, bookings...'
                          : 'Search policy clauses or keywords...'
                      }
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
                </View>
              </View>

              {searchTerms.length > 0 && (
                <Text style={styles.searchStatusText}>
                  Showing {filteredSections.length} matching{' '}
                  {filteredSections.length === 1 ? 'section' : 'sections'} for "
                  {searchQuery.trim()}"
                </Text>
              )}
            </View>

            {/* Filtered Content Card */}
            {filteredSections.length > 0 ? (
              <View style={[styles.contentCard, isDesktop && styles.contentCardDesktop]}>
                {filteredSections.map((section) => renderSectionBlocks(section))}
              </View>
            ) : (
              <View style={styles.emptySearchCard}>
                <MagnifyingGlass size={28} color="#94A3B8" weight="duotone" />
                <Text style={styles.emptySearchTitle}>No Matching Sections Found</Text>
                <Text style={styles.emptySearchSubtitle}>
                  No sections in {displayTitle} matched "{searchQuery.trim()}". Try another keyword or clear your search.
                </Text>
                <TouchableOpacity
                  style={styles.clearSearchButton}
                  onPress={() => setSearchQuery('')}
                >
                  <Text style={styles.clearSearchButtonText}>Show All Sections</Text>
                </TouchableOpacity>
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
    maxWidth: 860,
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
    maxWidth: '72%',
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
    maxWidth: 860,
  },
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: spacing.sm,
  },
  docBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  docBadgeText: {
    fontSize: 11,
    fontFamily: typography.bold,
    color: colors.primary,
    letterSpacing: 0.5,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
  },
  updatedText: {
    fontSize: 12,
    fontFamily: typography.medium,
    color: '#475569',
  },
  titleSearchRow: {
    flexDirection: 'column',
    gap: 12,
    marginTop: 4,
  },
  titleSearchRowDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  pageTitle: {
    fontSize: 24,
    fontFamily: typography.bold,
    color: '#0F172A',
    flexShrink: 1,
  },
  pageTitleDesktop: {
    fontSize: 28,
  },
  searchWrapper: {
    width: '100%',
  },
  searchWrapperDesktop: {
    width: 320,
  },
  searchInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    fontFamily: typography.regular,
    paddingVertical: 0,
    ...Platform.select({
      web: { outlineStyle: 'none' as any },
    }),
  },
  searchStatusText: {
    fontSize: 12.5,
    color: '#64748B',
    fontFamily: typography.medium,
    marginTop: 10,
  },

  contentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  contentCardDesktop: {
    padding: spacing.xl,
  },
  sectionBlock: {
    marginBottom: spacing.sm,
  },
  headingWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  headingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  sectionHeading: {
    fontSize: 17,
    fontFamily: typography.bold,
    color: '#0F172A',
    flex: 1,
  },
  listContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: spacing.md,
    marginVertical: spacing.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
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
  bodyText: {
    fontSize: 15,
    lineHeight: 24,
    color: '#334155',
    marginBottom: spacing.md,
    fontFamily: typography.regular,
  },
  highlightedMatch: {
    backgroundColor: '#FEF08A',
    color: '#0F172A',
    fontWeight: '700',
  },

  emptySearchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  emptySearchTitle: {
    fontSize: 17,
    fontFamily: typography.bold,
    color: '#0F172A',
    marginTop: 12,
    marginBottom: 6,
  },
  emptySearchSubtitle: {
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
