import type { MessageRenderer, Theme, ThemeBg } from '@earendil-works/pi-coding-agent';
import { Box, Text, type TuiMouseEvent, VStack } from '@earendil-works/pi-tui';
import type { AgentCallContext, EnhancedSubAgentMessage, SubAgentMessageContent } from '../domain/sub-agent-session.js';
import { TUIStateStore } from './tui-state-store.js';

/**
 * A component that manages its own expanded/collapsed state via TUIStateStore.
 */
class CollapsibleSubAgentBox extends Box {
    private _sessionId: string;
    private _subAgentType: string;
    private _content: SubAgentMessageContent;
    private _theme: Theme;
    private _message: EnhancedSubAgentMessage;

    constructor(message: EnhancedSubAgentMessage, theme: Theme) {
        // Cycle background colors based on depth (simplified)
        const depthColors: ThemeBg[] = ['customMessageBg', 'toolPendingBg', 'toolSuccessBg'];
        let bgColor = depthColors[message.context.depth % depthColors.length];

        if (message.status === 'Error') {
            bgColor = 'toolErrorBg';
        }

        super(1, 1, (text) => theme.bg(bgColor, text));
        this._message = message;
        this._sessionId = message.sessionId;
        this._subAgentType = message.context.breadcrumbs[message.context.breadcrumbs.length - 1];
        this._content = message.content;
        this._theme = theme;

        // Indentation based on depth
        this.setPaddingX(message.context.depth * 2);
        this.build();
    }

    private build() {
        this.clear();
        const state = TUIStateStore.instance.getState(this._sessionId);
        const toggleIcon = state.isExpanded ? '▼' : '▶';
        const pinIcon = state.isPinned ? '📌' : '📍';

        // Header: [Pin] [Toggle] [Breadcrumbs] [Agent Name]
        const breadcrumbs = this._message.context.breadcrumbs.join(' > ');
        const headerText = `${pinIcon} ${toggleIcon} ${this._theme.style(breadcrumbs, { fg: 'dim' })} > ${this._theme.style(this._subAgentType, { bold: true, fg: 'accent' })}`;

        const header = new Text(this._theme.style(headerText, {}), 0, 0);

        const children = [header];

        if (state.isExpanded) {
            // Error Message
            if (this._message.status === 'Error') {
                children.push(
                    new Text(
                        this._theme.style(`❌ ERROR: ${this._message.content}`, { fg: 'error', bold: true }),
                        0,
                        0,
                    ),
                );
            } else {
                // Metrics Badge
                if (this._message.metrics) {
                    const duration = (this._message.metrics.durationMs / 1000).toFixed(2);
                    const tokens = this._message.metrics.tokensUsed ?? 0;
                    const metricsText = this._theme.fg('dim', `  ⏱ ${duration}s  🪙 ${tokens} tokens`);
                    children.push(new Text(metricsText, 0, 0));
                }

                if (typeof this._content === 'string') {
                    children.push(new Text(this._content, 0, 0));
                } else {
                    const bodyChildren = this._content.map((item) => {
                        if (typeof item === 'string') return new Text(item, 0, 0);
                        if (item && typeof item === 'object' && 'type' in item) {
                            const content = item as { type: string; text?: string; url?: string };
                            if (content.type === 'text' && content.text) return new Text(content.text, 0, 0);
                            if (content.type === 'image' && content.url) {
                                return new Text(this._theme.fg('dim', `[Image: ${content.url}]`));
                            }
                        }
                        return new Text(JSON.stringify(item), 0, 0);
                    });
                    children.push(...bodyChildren);
                }
            }
        } else {
            children.push(new Text(this._theme.fg('dim', ' (collapsed)'), 0, 0));
        }

        this.addChild(new VStack(children, { gap: 0 }));
    }

    override handleMouse(event: TuiMouseEvent): ReturnType<Box['handleMouse']> {
        if (event.type !== 'click') return super.handleMouse(event);

        // Simple logic to distinguish between pin and toggle clicks based on X coordinate
        if (event.x < 2) {
            TUIStateStore.instance.togglePin(this._sessionId);
        } else {
            TUIStateStore.instance.toggleExpansion(this._sessionId);
        }

        this.build();
        return super.handleMouse(event);
    }
}

// Renders sub-agent responses with a distinct visual style and internal collapsible state.
export const subAgentMessageRenderer: MessageRenderer = (message, _options, theme) => {
    const details = (message.details ?? {}) as Partial<EnhancedSubAgentMessage> & { subAgentType?: string };

    // Construct EnhancedSubAgentMessage from details
    const enhancedMessage: EnhancedSubAgentMessage = {
        sessionId: details.sessionId ?? `session-${Math.random().toString(36).substr(2, 9)}`,
        content: message.content,
        context:
            details.context ??
            ({
                agentId: details.subAgentType ?? 'sub-agent',
                depth: 0,
                breadcrumbs: [details.subAgentType ?? 'sub-agent'],
            } satisfies AgentCallContext),
        metrics: details.metrics,
        status: details.status ?? 'Completed',
    };

    return new CollapsibleSubAgentBox(enhancedMessage, theme);
};
