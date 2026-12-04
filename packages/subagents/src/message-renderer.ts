import type { MessageRenderer } from "@earendil-works/pi-coding-agent";
import { Box, Text } from "@earendil-works/pi-tui";

export const subAgentMessageRenderer: MessageRenderer = (message, options, theme) => {
    const subAgentType = (message.details as any)?.subAgentType ?? "sub-agent";
    const box = new Box(1, 1, (text) => theme.bg("customMessageBg", text));
    box.addChild(new Text(`${theme.bold(`[Sub-Agent: ${subAgentType}]`)}\n${message.content}`));
    return box;
};