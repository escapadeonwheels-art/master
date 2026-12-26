import Constants from 'expo-constants';
import { Platform, Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const STRAPI_URL = process.env.EXPO_PUBLIC_STRAPI_URL || Constants.expoConfig?.extra?.strapiUrl;
export const PAGINATION_LIMIT = Number(process.env.EXPO_PUBLIC_PAGINATION_LIMIT || Constants.expoConfig?.extra?.paginationLimit || 10); 

const requestedFields = [
  'documentId',
  'type',
  'subtype',
  'title',
  'slug',
  'location',
  'price',
  'price_number',
  //'rating',
  //'reviews',
  //'description',
  'featured',
  'duration'
];

const fieldsQueryString = requestedFields
  .map((field, index) => `fields[${index}]=${field}`)
  .join('&');

interface FetchArticlesParams {
  page?: number;
  searchQuery?: string;
  subtype?: string | null;
  maxPrice?: number;
  region?: string | null;
  duration?: number;
  slug?: string; // 🎯 Added explicit slug parameter filtering mapping contract
  limit?: number; // 🎯 Added optional limit property to dynamically override global constants
  sortBy?: string | null;
}

/**
 * Fetches filtered and paginated articles from Strapi
 */
export const fetchArticles = async ({
  page = 1,
  searchQuery = '',
  subtype = null,
  maxPrice = 2000000,
  region = null,
  duration = 30,
  slug = '',
  limit,
  sortBy = null
}: FetchArticlesParams = {}): Promise<Service[]> => {
  try {
    const loadedServices: Service[] = [];

    // Determine target size dynamically based on parameter presence
    const activePageSize = limit !== undefined ? limit : PAGINATION_LIMIT;
    
    let url = `${STRAPI_URL}/api/articles?pagination[page]=${page}&pagination[pageSize]=${activePageSize}&${fieldsQueryString}&populate[image][fields][0]=url`;
    
    if (slug.trim() !== '') {
      url += `&filters[slug][$eq]=${encodeURIComponent(slug.trim())}`;
    }

    if (searchQuery.trim() !== '') {
      const cleanQuery = encodeURIComponent(searchQuery.trim());
      url += `&filters[$or][0][title][$containsi]=${cleanQuery}&filters[$or][1][location][$containsi]=${cleanQuery}`;
    }
    
    if (subtype) {
      const cleanSubtype = encodeURIComponent(subtype.trim());
      url += `&filters[subtype][$containsi]=${cleanSubtype}`;
    }
    
    if (maxPrice && maxPrice < 2000000) {
      url += `&filters[price_number][$lte]=${maxPrice}`;
    }

    if (duration && duration < 30) {
      url += `&filters[duration][$lte]=${duration}`;
    }

    if (region) {
      url += `&filters[type][$eq]=${region}`; 
    }

    if (sortBy === 'featured:desc') {
      url += `&filters[featured][$eq]=true&sort[0]=createdAt:desc`;
    } else if (sortBy) {
      url += `&sort[0]=${sortBy}`;
    }
    
    const response = await fetch(url);
    if (!response.ok) return [];
    
    const json = await response.json();
    const rawData = json?.data || [];

    for (let i = 0; i < rawData.length; i++) {
      const item = rawData[i];

      let imageUrl = 'https://picsum.photos'; 
      if (item.image) {
        if (Array.isArray(item.image) && item.image[0]?.url) {
          imageUrl = item.image[0].url;
        } else if (item.image.url) {
          imageUrl = item.image.url;
        }
      }

      if (imageUrl && !imageUrl.startsWith('http')) {
        imageUrl = `${STRAPI_URL}${imageUrl}`;
      }

      // Extract the slug exactly as it is without text transformations or fallbacks
      const verifiedSlug = item.slug || item.attributes?.slug || item.slug_name || '';
      
      console.log(`[CHECKPOINT 1 - DATA LAYER] 
        👉 Title: "${item.title}"
        👉 Slug: "${verifiedSlug}"
        👉 Document ID: "${item.documentId || item.id}"
        👉 Featured: "${item.featured}"
      `);
      loadedServices.push({
        id: String(item.documentId || item.id),
        type: item.type,
        subtype: item.subtype || '',
        title: item.title,
        slug: verifiedSlug, 
        location: item.location,
        price: item.price ? String(item.price) : `₹${Number(item.price_number || 0).toLocaleString('en-IN')}`,
        price_number: item.price_number !== undefined && item.price_number !== null 
          ? Number(item.price_number) 
          : (Number(String(item.price).replace(/[^0-9]/g, '')) || 0),
        rating: Number(item.rating) || 0,
        reviews: Number(item.reviews) || 0,
        image: imageUrl, 
        host: 'x',
        description: item.description || '',
        featured: item.featured,
        duration: item.duration !== undefined && item.duration !== null ? Number(item.duration) : undefined,
        content: [], 
      });
    }
    
    return loadedServices;
  } catch (error) {
    console.error("Strapi Load Error: ", error);
    return []; 
  }
};

export const fetchArticleContent = async (documentId: string): Promise<StrapiRichTextContentNode[]> => {
  try {
    const response = await fetch(`${STRAPI_URL}/api/articles/${documentId}?fields=content`);
    if (!response.ok) {
      console.error(`Fetch content failed with status: ${response.status}`);
      return [];
    }
    const json = await response.json();
    return json?.data?.content || [];
  } catch (error) {
    console.error(`Failed loading content for article ${documentId}:`, error);
    return [];
  }
};

interface StrapiTextChild {
  text: string;
  type: 'text';
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

interface StrapiHeadingBlock {
  type: 'heading';
  level: 1 | 2 | 3 | 4 | 5 | 6;
  children: StrapiTextChild[];
}

interface StrapiParagraphBlock {
  type: 'paragraph';
  children: StrapiTextChild[];
}

interface StrapiListItemBlock {
  type: 'list-item';
  children: StrapiTextChild[];
}

interface StrapiListBlock {
  type: 'list';
  format: 'unordered' | 'ordered';
  children: StrapiListItemBlock[];
}

export type StrapiRichTextContentNode = 
  | StrapiHeadingBlock 
  | StrapiParagraphBlock 
  | StrapiListBlock;

export interface Service {
  id: string;
  type: string;
  subtype: string;
  title: string;
  slug: string; // 👈 Extended interface parameter definition profile contract
  location: string;
  price: string;          
  price_number: number;   
  rating: number;
  reviews: number;
  image: string;
  host: string;
  description: string;
  content: StrapiRichTextContentNode[];
  featured?: string;
  duration?: number;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  summary: string;
  publishedAt: string;
  image: string;
  content: StrapiRichTextContentNode[];
  relatedArticles: Array<{
    id: string;
    title: string;
    slug: string;
    location: string;
    price: string;
  }>;
}

export const fetchBlogs = async (page = 1, limit = PAGINATION_LIMIT): Promise<BlogPost[]> => {
  try {
    const url = `${STRAPI_URL}/api/blogs?pagination[page]=${page}&pagination[pageSize]=${limit}&populate=*&sort[0]=publishedAt:desc`;
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Strapi Blogs Error (${response.status}):`, await response.text());
      return [];
    }

    const json = await response.json();
    const rawData = json?.data || [];

    return rawData.map((item: any) => {
      const media = item.image || item.coverImage;
      let imageUrl = '';
      if (media) {
        imageUrl = Array.isArray(media) ? media[0]?.url : media.url;
      }
      if (imageUrl && !imageUrl.startsWith('http')) {
        imageUrl = `${STRAPI_URL}${imageUrl}`;
      }

      const linkedTours = item.articles || item.tours || [];

      return {
        id: String(item.documentId || item.id),
        title: item.title || '',
        slug: item.slug || '',
        summary: item.summary || item.description || '',
        publishedAt: item.publishedAt || '',
        image: imageUrl,
        content: item.content || [],
        relatedArticles: linkedTours.map((art: any) => ({
          id: String(art.documentId || art.id),
          title: art.title || '',
          slug: art.slug || '',
          location: art.location || '',
          price: art.price ? String(art.price) : '',
        })),
      };
    });
  } catch (error) {
    console.error('Strapi Blog Load Error:', error);
    return [];
  }
};

export const fetchBlogBySlug = async (slug: string): Promise<BlogPost | null> => {
  try {
    const url = `${STRAPI_URL}/api/blogs?filters[slug][$eq]=${encodeURIComponent(slug.trim())}&populate=*`;
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Strapi Blog Slug Error (${response.status}):`, await response.text());
      return null;
    }

    const json = await response.json();
    const item = json?.data?.[0];
    if (!item) return null;

    const media = item.image || item.coverImage;
    let imageUrl = '';
    if (media) {
      imageUrl = Array.isArray(media) ? media[0]?.url : media.url;
    }
    if (imageUrl && !imageUrl.startsWith('http')) {
      imageUrl = `${STRAPI_URL}${imageUrl}`;
    }

    const linkedTours = item.articles || item.tours || [];

    return {
      id: String(item.documentId || item.id),
      title: item.title || '',
      slug: item.slug || '',
      summary: item.summary || item.description || '',
      publishedAt: item.publishedAt || '',
      image: imageUrl,
      content: item.content || [],
      relatedArticles: linkedTours.map((art: any) => ({
        id: String(art.documentId || art.id),
        title: art.title || '',
        slug: art.slug || '',
        location: art.location || '',
        price: art.price ? String(art.price) : '',
      })),
    };
  } catch (error) {
    console.error('Failed resolving blog slug:', error);
    return null;
  }
};

// --- ABOUT US & POLICY DATA LAYER ---

export interface Founder {
  id: string;
  name: string;
  role: string;
  bio: StrapiRichTextContentNode[] | string;
  biodata?: StrapiRichTextContentNode[] | string;
  avatar?: string;
  photos: string[];
}

export interface PolicyPageData {
  id: string;
  title: string;
  slug: string;
  lastUpdated?: string;
  content: StrapiRichTextContentNode[] | string;
}

// ✅ In-memory module cache variables
let cachedAboutUs: AboutUsData | null = null;
const cachedPolicies: Record<string, PolicyPageData> = {};

export interface AboutUsData {
  heroTitle: string;
  story: StrapiRichTextContentNode[] | string;
  photos: string[]; // ✅ Top-level About Us photos
  founders: Founder[];
}

export const fetchAboutUs = async (): Promise<AboutUsData | null> => {
  if (cachedAboutUs) {
    return cachedAboutUs;
  }

  try {
    // ✅ Matches exact case-sensitive schema attributes: "photos" and "Founders"
    const url = `${STRAPI_URL}/api/about-us?populate[photos]=true&populate[Founders][populate]=*`;
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Strapi About Us Error (${response.status}):`, await response.text());
      return null;
    }

    const json = await response.json();
    const item = json?.data;
    if (!item) return null;

    // 1. Extract top-level About Us photos
    const rawTopPhotos = Array.isArray(item.photos) ? item.photos : item.photos?.data || [];
    const topPhotoUrls = rawTopPhotos
      .map((p: any) => {
        const rawUrl = p.url || p.attributes?.url || '';
        if (!rawUrl) return '';
        return rawUrl.startsWith('http') ? rawUrl : `${STRAPI_URL}${rawUrl}`;
      })
      .filter(Boolean);

    // 2. Extract capitalized "Founders" component items (`name`, `role`, `biodata`, `avatar`)
    const rawFounders = item.Founders || [];
    const founders: Founder[] = rawFounders.map((f: any, idx: number) => {
      // Single media field `avatar` from components_founders_founders
      const rawAvatarObj = Array.isArray(f.avatar)
        ? f.avatar[0]
        : f.avatar?.data || f.avatar;
      const rawAvatarUrl = rawAvatarObj?.url || rawAvatarObj?.attributes?.url || '';
      const avatarUrl = rawAvatarUrl
        ? rawAvatarUrl.startsWith('http')
          ? rawAvatarUrl
          : `${STRAPI_URL}${rawAvatarUrl}`
        : '';

      // Also support multi-photo media fields if added later
      const mediaField = f.photos || f.images || f.photo || f.image;
      const rawPhotos = Array.isArray(mediaField)
        ? mediaField
        : mediaField?.data || (mediaField ? [mediaField] : []);

      const photoUrls = rawPhotos
        .map((p: any) => {
          const rawUrl = p.url || p.attributes?.url || '';
          if (!rawUrl) return '';
          return rawUrl.startsWith('http') ? rawUrl : `${STRAPI_URL}${rawUrl}`;
        })
        .filter(Boolean);

      const bioBlocks = f.biodata || f.bio || [];

      return {
        id: String(f.id || idx),
        name: f.name || '',
        role: f.role || '',
        bio: bioBlocks,
        biodata: bioBlocks,
        avatar: avatarUrl,
        photos: avatarUrl ? [avatarUrl, ...photoUrls] : photoUrls,
      };
    });

    cachedAboutUs = {
      heroTitle: item.title || 'About Us',
      story: item.company || [],
      photos: topPhotoUrls,
      founders,
    };

    return cachedAboutUs;
  } catch (error) {
    console.error('Failed loading About Us:', error);
    return null;
  }
};

/**
 * Fetches a specific Policy/Legal/FAQ page by slug once and caches it in memory.
 */
export const fetchPolicyBySlug = async (slug: string): Promise<PolicyPageData | null> => {
  const cleanSlug = slug.trim();
  if (cachedPolicies[cleanSlug]) {
    return cachedPolicies[cleanSlug];
  }

  try {
    const url = `${STRAPI_URL}/api/policies?filters[slug][$eq]=${encodeURIComponent(cleanSlug)}`;
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Strapi Policy Error (${response.status}):`, await response.text());
      return null;
    }

    const json = await response.json();
    const item = json?.data?.[0];
    if (!item) return null;

    // Format ISO datetime from `last_updated` (e.g., "2026-12-19T13:30:00.000Z" -> "19 Dec 2026")
    const rawTimestamp = item.last_updated || item.updatedAt || '';
    const formattedDate = rawTimestamp
      ? new Date(rawTimestamp).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '';

    const parsedPolicy: PolicyPageData = {
      id: String(item.documentId || item.id),
      title: item.title || '',
      slug: item.slug || cleanSlug,
      lastUpdated: formattedDate,
      content: item.content || [],
    };

    cachedPolicies[cleanSlug] = parsedPolicy;
    return parsedPolicy;
  } catch (error) {
    console.error(`Failed loading policy (${cleanSlug}):`, error);
    return null;
  }
};

// --- FAVORITES DATA LAYER ---

export interface FavoriteRecord {
  id: string; // favorite.documentId
  articleId?: string; // article.documentId
  blogId?: string; // blog.documentId
}

/**
 * Reads the logged-in user's JWT from SecureStore (native) or localStorage (web)
 */
export const getAuthToken = async (): Promise<string | null> => {
  try {
    const readKey = async (key: string) =>
      Platform.OS === 'web'
        ? window.localStorage.getItem(key)
        : await SecureStore.getItemAsync(key);

    const directToken = (await readKey('jwt')) || (await readKey('userToken')) || (await readKey('token'));
    if (directToken) return directToken;

    const rawUser = await readKey('userData');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      return parsed?.jwt || parsed?.token || null;
    }
    return null;
  } catch (e) {
    console.error('Failed reading auth token:', e);
    return null;
  }
};

/**
 * Displays a consistent login prompt on Web & Mobile when a guest taps a heart icon
 */
export const promptLoginForFavorites = (onNavigateToLogin?: () => void) => {
  const title = 'Login Required';
  const message = 'Please log in first to save tours and stories to your favorites.';

  if (Platform.OS === 'web') {
    if (onNavigateToLogin) {
      const goToLogin = window.confirm(`${message}\n\nWould you like to go to the Login screen now?`);
      if (goToLogin) onNavigateToLogin();
    } else {
      window.alert(message);
    }
    return;
  }

  Alert.alert(
    title,
    message,
    onNavigateToLogin
      ? [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log In', onPress: onNavigateToLogin },
        ]
      : [{ text: 'OK' }]
  );
};

/**
 * Fetches all favorites for the currently logged-in user
 */
export const fetchUserFavorites = async (): Promise<FavoriteRecord[]> => {
  try {
    const token = await getAuthToken();
    if (!token) return [];

    const url = `${STRAPI_URL}/api/favorites?populate[article][fields][0]=documentId&populate[blog][fields][0]=documentId&pagination[pageSize]=100`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) return [];
    const json = await response.json();
    const rawData = json?.data || [];

    return rawData.map((item: any) => ({
      id: String(item.documentId || item.id),
      articleId: item.article?.documentId ? String(item.article.documentId) : undefined,
      blogId: item.blog?.documentId ? String(item.blog.documentId) : undefined,
    }));
  } catch (error) {
    console.error('Failed fetching user favorites:', error);
    return [];
  }
};

/**
 * Bookmarks an article or blog for the logged-in user
 */
export const addFavorite = async (payload: {
  articleId?: string;
  blogId?: string;
}): Promise<FavoriteRecord | null> => {
  try {
    const token = await getAuthToken();
    if (!token) return null;

    const bodyData: Record<string, string> = {};
    if (payload.articleId) bodyData.article = payload.articleId;
    if (payload.blogId) bodyData.blog = payload.blogId;

    const response = await fetch(`${STRAPI_URL}/api/favorites`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ data: bodyData }),
    });

    if (!response.ok) {
      console.error('Add favorite failed:', await response.text());
      return null;
    }

    const json = await response.json();
    const created = json?.data;
    if (!created) return null;

    return {
      id: String(created.documentId || created.id),
      articleId: payload.articleId,
      blogId: payload.blogId,
    };
  } catch (error) {
    console.error('Error adding favorite:', error);
    return null;
  }
};

/**
 * Removes a favorite by its favorite.documentId
 */
export const removeFavorite = async (favoriteDocumentId: string): Promise<boolean> => {
  try {
    const token = await getAuthToken();
    if (!token) return false;

    const response = await fetch(`${STRAPI_URL}/api/favorites/${favoriteDocumentId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.ok;
  } catch (error) {
    console.error('Error removing favorite:', error);
    return false;
  }
};
