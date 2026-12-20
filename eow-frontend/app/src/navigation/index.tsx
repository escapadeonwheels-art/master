import { useState, useEffect, useRef } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as SecureStore from 'expo-secure-store'; 
import { MagnifyingGlass, User, Envelope, Newspaper } from 'phosphor-react-native';
import SplashScreen from '../screens/Auth/SplashScreen';
import OnboardingScreen from '../screens/Onboarding/OnboardingScreen';
import LoginScreen from '../screens/Auth/LoginScreen';
import RegisterScreen from '../screens/Auth/RegisterScreen';
import ForgotPasswordScreen from '../screens/Auth/ForgotPasswordScreen';
import ExploreScreen from '../screens/Explore/ExploreScreen';
import BookingDetailsScreen from '../screens/Details/BookingDetailsScreen';
import ProfileScreen from '../screens/Profile/ProfileScreen';
import ContactUsScreen from '../screens/Bookings/ContactUsScreen';
import CustomTabBar from '../components/navigation/CustomTabBar';
import BlogListScreen from '../screens/Blogs/BlogListScreen';
import BlogDetailsScreen from '../screens/Blogs/BlogDetailsScreen';
import AboutUsScreen from '../screens/Profile/AboutUsScreen';
import PolicyScreen from '../screens/Profile/PolicyScreen';


const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function ExploreStack() {
  return (
    <Stack.Navigator initialRouteName="ExplorePlaces">
      <Stack.Screen name="ExplorePlaces" component={ExploreScreen} options={{ title: 'Explore', headerShown: false }} />
      <Stack.Screen name="ContactUs" component={ContactUsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="BookingDetails" component={BookingDetailsScreen} options={{ title: 'Tour Details', headerShown: false }} />
      <Stack.Screen name="AboutUs" component={AboutUsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Policy" component={PolicyScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}

function BlogsStack() {
  return (
    <Stack.Navigator initialRouteName="BlogsList">
      <Stack.Screen name="BlogsList" component={BlogListScreen} options={{ title: 'Blogs', headerShown: false }} />
      <Stack.Screen name="BlogDetails" component={BlogDetailsScreen} options={{ title: 'Blog Details', headerShown: false }} />
      <Stack.Screen name="BookingDetails" component={BookingDetailsScreen} options={{ title: 'Tour Details', headerShown: false }} />
    </Stack.Navigator>
  );
}

function ContactUsStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="ContactUsMain" component={ContactUsScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}

function ProfileStack({ onSignOut }: { onSignOut: () => void }) {
  return (
    <Stack.Navigator initialRouteName="ProfileMain" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ProfileMain">
        {() => <ProfileScreen onAuthenticate={onSignOut} />}
      </Stack.Screen>
      <Stack.Screen name="AboutUs" component={AboutUsScreen} />
      <Stack.Screen name="Policy" component={PolicyScreen} />
    </Stack.Navigator>
  );
}

// Nested Stack containing login, registration and password recovery panels
function LoginTabStack({ onAuthenticate }: { onAuthenticate: () => void }) {
  return (
    <Stack.Navigator initialRouteName="LoginMain" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="LoginMain">
        {({ navigation }) => (
          <LoginScreen
            onLogin={onAuthenticate}
            onNavigateToRegister={() => navigation.navigate('Register' as never)}
            onNavigateToForgotPassword={() => navigation.navigate('ForgotPassword' as never)}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Register">
        {({ navigation }) => (
          <RegisterScreen
            onRegister={onAuthenticate}
            onNavigateToLogin={() => navigation.navigate('LoginMain' as never)}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="ForgotPassword">
        {({ navigation }) => (
          <ForgotPasswordScreen
            onBack={() => navigation.goBack()}
            onSubmit={() => navigation.navigate('LoginMain' as never)}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="BlogDetails" component={BlogDetailsScreen} />
      <Stack.Screen name="AboutUs" component={AboutUsScreen} />
      <Stack.Screen name="Policy" component={PolicyScreen} />

    </Stack.Navigator>
  );
}

interface MainTabsProps {
  onAuthenticate: (status: boolean) => void;
  isAuthenticated: boolean; 
}

function MainTabs({ onAuthenticate, isAuthenticated }: MainTabsProps) {
  const navigation = useNavigation();
  const prevAuthRef = useRef<boolean>(isAuthenticated);

  // Only redirect to Explore when the user actively transitions from logged-out -> logged-in,
  // preserving incoming deep links (like /blogs/:slug) when restoring a session on page load.
  useEffect(() => {
    if (!prevAuthRef.current && isAuthenticated) {
      navigation.navigate('Explore' as never);
    }
    prevAuthRef.current = isAuthenticated;
  }, [isAuthenticated, navigation]);

  return (
    <Tab.Navigator
      initialRouteName="Explore"
      screenOptions={{
        tabBarActiveTintColor: '#FF385C',
        tabBarInactiveTintColor: '#717171',
        headerShown: false,
      }}
      tabBar={(props) => <CustomTabBar {...props} />}
    >
      <Tab.Screen
        name="Explore"
        component={ExploreStack}
        listeners={({ navigation: tabNav, route }) => ({
          tabPress: (e) => {
            if (typeof e?.preventDefault === 'function') {
              e.preventDefault();
            }
            const nestedState = (route as any)?.state;
            const currentNestedRoute =
              nestedState?.routes?.[nestedState.index ?? 0]?.name;
            const isOnSlugDetail =
              currentNestedRoute && currentNestedRoute !== 'ExplorePlaces';
            const isColdDeepLink =
              nestedState &&
              nestedState.routes?.length === 1 &&
              currentNestedRoute === 'BookingDetails';

            if (isOnSlugDetail || isColdDeepLink) {
              tabNav.navigate('Explore', {
                screen: 'ExplorePlaces',
              });
            }
          },
        })}
        options={{
          tabBarIcon: ({ color, size }) => <MagnifyingGlass size={size} color={color} />,
        }}
      />
      
      <Tab.Screen
        name="Contact Us"
        component={ContactUsStack}
        options={{
          tabBarIcon: ({ color, size }) => <Envelope size={size} color={color} />,
        }}
      />

      <Tab.Screen
        name="Blogs"
        component={BlogsStack}
        listeners={({ navigation: tabNav, route }) => ({
          tabPress: (e) => {
            if (typeof e?.preventDefault === 'function') {
              e.preventDefault();
            }
            const nestedState = (route as any)?.state;
            const currentNestedRoute =
              nestedState?.routes?.[nestedState.index ?? 0]?.name;

            if (currentNestedRoute && currentNestedRoute !== 'BlogsList') {
              tabNav.navigate('Blogs', {
                screen: 'BlogsList',
              });
            }
          },
        })}
        options={{
          tabBarLabel: 'Blogs',
          tabBarIcon: ({ color, size }) => <Newspaper size={size} color={color} />,
        }}
      />

      {/* DYNAMIC PROFILE TAB CONTAINER */}
      {isAuthenticated ? (
        <Tab.Screen
          name="Profile"
          listeners={({ navigation: tabNav, route }) => ({
            tabPress: (e) => {
              if (typeof e?.preventDefault === 'function') {
                e.preventDefault();
              }
              const nestedState = (route as any)?.state;
              const currentNestedRoute =
                nestedState?.routes?.[nestedState.index ?? 0]?.name;

              if (currentNestedRoute && currentNestedRoute !== 'ProfileMain') {
                tabNav.navigate('Profile', {
                  screen: 'ProfileMain',
                });
              }
            },
          })}
          options={{
            tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
          }}
        >
          {() => <ProfileStack onSignOut={() => onAuthenticate(false)} />}
        </Tab.Screen>
      ) : (
        <Tab.Screen
          name="Profile"
          listeners={({ navigation: tabNav, route }) => ({
            tabPress: (e) => {
              if (typeof e?.preventDefault === 'function') {
                e.preventDefault();
              }
              const nestedState = (route as any)?.state;
              const currentNestedRoute =
                nestedState?.routes?.[nestedState.index ?? 0]?.name;

              if (currentNestedRoute && currentNestedRoute !== 'LoginMain') {
                tabNav.navigate('Profile', {
                  screen: 'LoginMain',
                });
              }
            },
          })}
          options={{
            tabBarLabel: 'Login',
            tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
          }}
        >
          {() => <LoginTabStack onAuthenticate={() => onAuthenticate(true)} />}
        </Tab.Screen>
      )}
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const [isLoading, setIsLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false); 

  // Check storage arrays on application startup to handle active sessions
  useEffect(() => {
    const runStartupSessionVerification = async () => {
      try {
        let activeToken = null;
        if (Platform.OS === 'web') {
          activeToken = window.localStorage.getItem('userToken');
        } else {
          activeToken = await SecureStore.getItemAsync('userToken');
        }

        if (activeToken) {
          setIsAuthenticated(true);
        }
      } catch (err) {
        console.error('Failed to verify session status on startup:', err);
      } finally {
        setIsLoading(false);
      }
    };

    runStartupSessionVerification();
  }, []);

  if (isLoading) {
    return <SplashScreen />;
  }

  if (showOnboarding) {
    return <OnboardingScreen onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <MainTabs 
      isAuthenticated={isAuthenticated}
      onAuthenticate={(status: boolean) => setIsAuthenticated(status)} 
    />
  );
}
