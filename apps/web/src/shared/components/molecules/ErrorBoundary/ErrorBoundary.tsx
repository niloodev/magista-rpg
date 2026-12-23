"use client";

import { Component } from "react";

import { Button, Text } from "@/shared/components/atoms";

import { ERROR_BOUNDARY_TEXTS } from "./ErrorBoundary.constants";
import type { ErrorBoundaryProps, ErrorBoundaryState } from "./ErrorBoundary.types";

/**
 * Keeps an error in one window or panel from taking the whole page down: only that part becomes a notice with
 * "Tentar de novo". React only offers this through a class.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  retry = () => this.setState({ failed: false });

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center"
      >
        <Text className="text-foreground">{ERROR_BOUNDARY_TEXTS.title}</Text>
        <Text variant="body">{ERROR_BOUNDARY_TEXTS.body}</Text>
        <Button variant="secondary" size="sm" onClick={this.retry}>
          {ERROR_BOUNDARY_TEXTS.retry}
        </Button>
      </div>
    );
  }
}
