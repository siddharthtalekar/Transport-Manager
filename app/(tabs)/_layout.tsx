import React from 'react';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, TouchTarget, Typography } from '@/theme';

type TabIconProps = {
  name: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
};

function TabIcon({ name, color }: TabIconProps) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={23} color={color} />
    </View>
  );
}

export default function TabLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 84 : TouchTarget + 16,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
          paddingTop: 8,
          elevation: 8,
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontSize: Typography.sizes.xs,
          fontWeight: Typography.weights.semibold,
        },
        headerStyle: {
          backgroundColor: Colors.surface,
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: Colors.border,
        },
        headerTintColor: Colors.primary,
        headerTitleStyle: {
          fontWeight: Typography.weights.bold,
          fontSize: Typography.sizes.xl,
          color: Colors.text,
        },
      }}
    >
      <Tabs.Screen
        name="farmers/index"
        options={{
          title: t('tabs.farmers'),
          tabBarLabel: t('tabs.farmers'),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              name={focused ? 'people' : 'people-outline'}
              color={String(color ?? Colors.textSecondary)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="trips/index"
        options={{
          title: t('tabs.trips'),
          tabBarLabel: t('tabs.trips'),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              name={focused ? 'car' : 'car-outline'}
              color={String(color ?? Colors.textSecondary)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="money/index"
        options={{
          title: t('tabs.money'),
          tabBarLabel: t('tabs.money'),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              name={focused ? 'wallet' : 'wallet-outline'}
              color={String(color ?? Colors.textSecondary)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="plants/index"
        options={{
          title: t('tabs.plants'),
          tabBarLabel: t('tabs.plants'),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              name={focused ? 'leaf' : 'leaf-outline'}
              color={String(color ?? Colors.textSecondary)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings/index"
        options={{
          title: t('tabs.settings'),
          tabBarLabel: t('tabs.settings'),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              name={focused ? 'settings' : 'settings-outline'}
              color={String(color ?? Colors.textSecondary)}
            />
          ),
        }}
      />
    </Tabs>
  );
}
