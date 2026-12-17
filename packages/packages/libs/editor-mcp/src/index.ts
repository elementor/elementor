import './types/open-angie-request';

export { getAngieIframe, getAngieSdk, MessageEventType as AngieMessageEvenetType } from '@elementor/editor-angie-sdk';

export {
	McpServer,
	ResourceTemplate,
	type RegisteredResource,
	type ToolCallback,
} from '@modelcontextprotocol/sdk/server/mcp.js';
export { SamplingMessageSchema } from '@modelcontextprotocol/sdk/types.js';
export { isAngieAvailable } from './utils/is-angie-available';
export { canCreateWidget } from './utils/can-create-widget';
export { isAngieSidebarOpen } from './utils/is-angie-sidebar-open';
export * from './mcp-registry';
export { AngieMcpAdapter } from './adapters/angie-adapter';
export type { IMcpRegistrationAdapter } from './adapters/types';
export { createSampler } from './sampler';
export { toolPrompts } from './utils/prompt-builder';
export { ANGIE_MODEL_PREFERENCES, ANGIE_REQUIRED_RESOURCES, type AngieModelPreferences } from './angie-annotations';
export { getActiveChatInfo, type ActiveChatInfo } from './utils/get-active-chat-info';
export { hasLoadedEditorAngie } from './utils/open-loaded-editor-angie';
export type {
	AngieAgentContext,
	AngiePrompt,
	AngieState,
	EditorAngieWindowHost,
	OpenAngieCommonProperties,
	OpenAngiePluginProperties,
	OpenAngieRequest,
	OpenAngieSdkProperties,
} from './types/open-angie-request';
export { formatAngiePromptAsText } from './utils/format-angie-prompt';
export { sendPromptToAngie } from './utils/send-prompt-to-angie';
export { redirectToInstallation } from './utils/redirect-to-installation';
export { redirectToAppAdmin } from './utils/redirect-to-app-admin';
export { installAngiePlugin, type InstallAngieResult } from './utils/install-angie-plugin';
// Deprecated BC re-export: `saveAngieConsent` moved to `@elementor/ai-consent` in 4.5.0,
// but `elementorV2.editorMcp.saveAngieConsent` has been a public global since 4.2.0.
export { saveAngieConsent } from './utils/save-angie-consent';
export * from './init';
export {
	dispatchMcpStylesAppliedEvent,
	MCP_STYLES_APPLIED_EVENT,
	type McpStylesAppliedPayload,
} from './events/mcp-styles-applied-event';
