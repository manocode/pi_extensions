import type { MessageRenderer } from "@earendil-works/pi-coding-agent";
import { Box, Text, VStack, Component, TuiMouseEvent } from "@earendil-works/pi-tui";

/**
 * A component that manages its own expanded/collapsed state via mouse clicks.
 */
class CollapsibleSubAgentBox extends Box {
    private _expanded = false;
    private _subAgentType: string;
    private _content: string | any[];
    private _theme: any;

    constructor(subAgentType: string, content: string | any[], theme: any) {
        super(1, 1, (text) => theme.bg("customMessageBg", text));
        this._subAgentType = subAgentType;
        this._content = content;
        this._theme = theme;
        this.setPaddingX(0);
        this.build();
    }

    private build() {
        this.clear();
        const toggleIcon = this._expanded ? "▼" : "▶";
        const header = new Text(this._theme.style(`${toggleIcon} [Sub-Agent: ${this._subAgentType}]`, {
            fg: "accent",
            bold: true,
        }),0,0);
        
        const children = [header];
        if (!this._expanded) {
            children.push(new Text(this._theme.fg("dim", " (collapsed)"),0,0));
        } else if (typeof this._content === 'string') {
            children.push(new Text(this._content,0,0));
        } else {
            const bodyChildren = (this._content as any[]).map(item => {
                if (typeof item === 'string') return new Text(item,0,0);
                if (item.type === 'text') return new Text(item.text,0,0);
                if (item.type === 'image') return new Text(this._theme.fg("dim", `[Image: ${item.url}]`));
                return new Text(JSON.stringify(item),0,0);
            });
            children.push(...bodyChildren);
        }
        
        this.addChild(new VStack(children, { gap: 0 }));
    }

    override handleMouse(event: TuiMouseEvent): any {
        // Toggle expansion on click
        if (event.type !== 'click') {
            return { handled: false };
        }
        this._expanded = !this._expanded;
        this.build();
        return { handled: true };
    }
}

// Renders sub-agent responses with a distinct visual style and internal collapsible state.
export const subAgentMessageRenderer: MessageRenderer = (message, _options, theme) => {
    const subAgentType = (message.details as any)?.subAgentType ?? "sub-agent";
    return new CollapsibleSubAgentBox(subAgentType, message.content, theme);
};