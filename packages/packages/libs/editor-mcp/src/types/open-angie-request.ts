import type { AngieTriggerRequest } from '@elementor/editor-angie-sdk';

export type AngieState = 'plugin' | 'sdk' | 'promo' | 'hidden';

export type OpenAngieCommonProperties = {
	prompt: string;
};

export type OpenAngieSdkProperties = {
	context?: AngieTriggerRequest[ 'context' ];
	options?: AngieTriggerRequest[ 'options' ];
};

/**
 * The Angie plugin receives prompts through the URL hash, so it cannot get hidden context.
 * `prompt` is the full text for it: the agent context written out, then the user-facing prompt.
 */
export type OpenAngiePluginProperties = {
	prompt?: string;
};

/**
 * Agent-only context for one entry point. The SDK sends it with the next message, hidden from the
 * chat input, so the user-facing prompt can stay short and free of IDs and tool names.
 */
export type AngieAgentContext = {
	entryPoint: string;
	instructions?: string;
} & Record< string, unknown >;

export type AngiePrompt = {
	/** What the user sees in the chat input. */
	prompt: string;
	agentContext?: AngieAgentContext;
};

export type OpenAngieRequest = OpenAngieCommonProperties & {
	sdk?: OpenAngieSdkProperties;
	plugin?: OpenAngiePluginProperties;
};

export type EditorAngieWindowHost = {
	openAngie?: ( request: OpenAngieRequest ) => Promise< void > | void;
	getAngieState?: () => AngieState;
};

declare global {
	interface ElementorV2Global {
		editorAngie?: EditorAngieWindowHost;
	}

	interface Window {
		elementorV2?: ElementorV2Global;
	}
}

export {};
