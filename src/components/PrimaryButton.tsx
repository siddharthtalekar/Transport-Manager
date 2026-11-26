import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  variant?: 'solid' | 'outline';
  style?: ViewStyle;
}

export function PrimaryButton({
  label,
  onPress,
  icon,
  variant = 'solid',
  style,
}: PrimaryButtonProps) {
  const isSolid = variant === 'solid';
  return (
    <TouchableOpacity
      style={[
        styles.base,
        isSolid ? styles.solid : styles.outline,
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={20}
          color={isSolid ? Colors.textInverse : Colors.primary}
          style={styles.icon}
        />
      ) : null}
      <Text style={[styles.label, isSolid ? styles.labelSolid : styles.labelOutline]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TouchTarget,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  solid: {
    backgroundColor: Colors.primary,
  },
  outline: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  icon: {
    marginRight: Spacing.sm,
  },
  label: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
  },
  labelSolid: {
    color: Colors.textInverse,
  },
  labelOutline: {
    color: Colors.primary,
  },
});
