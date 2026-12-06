import React from 'react';
import { View } from 'react-native';
import EmptyState from './EmptyState';
import { t } from '../../i18n';

interface State { failed: boolean }

/** Última rede de segurança: em vez de fechar o app, mostra uma tela com "tentar de novo". */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { failed: false };
  static getDerivedStateFromError(): State { return { failed: true }; }
  componentDidCatch(error: unknown) {
    if (__DEV__) console.error('[ErrorBoundary]', error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <EmptyState
          icon="alert-circle-outline"
          tone="danger"
          title={t('common.error')}
          subtitle={t('common.errorHint')}
          actionLabel={t('common.retry')}
          onAction={() => this.setState({ failed: false })}
        />
      </View>
    );
  }
}
