import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../../app/theme';

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  labels?: string[];
}

export function StepIndicator({ currentStep, totalSteps, labels }: StepIndicatorProps) {
  return (
    <View style={styles.container}>
      <View style={styles.stepsRow}>
        {Array.from({ length: totalSteps }, (_, i) => {
          const stepNum = i + 1;
          const isActive = stepNum === currentStep;
          const isCompleted = stepNum < currentStep;
          return (
            <React.Fragment key={i}>
              {i > 0 && (
                <View style={[styles.connector, isCompleted && styles.connectorCompleted]} />
              )}
              <View style={[
                styles.stepCircle,
                isActive && styles.stepCircleActive,
                isCompleted && styles.stepCircleCompleted,
              ]}>
                <Text style={[
                  styles.stepNumber,
                  (isActive || isCompleted) && styles.stepNumberActive,
                ]}>
                  {isCompleted ? '✓' : stepNum}
                </Text>
              </View>
            </React.Fragment>
          );
        })}
      </View>
      {labels && labels[currentStep - 1] && (
        <Text style={styles.stepLabel}>{labels[currentStep - 1]}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 40,
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  connector: {
    height: 2,
    width: 48,
    backgroundColor: theme.colors.border,
  },
  connectorCompleted: {
    backgroundColor: theme.colors.primary,
  },
  stepCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepCircleActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  stepCircleCompleted: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  stepNumber: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  stepNumberActive: {
    color: theme.colors.textInverse,
  },
  stepLabel: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
});
