import { type ComponentInstanceHeaderProps } from '@elementor/editor-components';
import { type ControlHeaderProps } from '@elementor/editor-controls';
import { type CustomCssHeaderProps, type StyleTabHeaderProps } from '@elementor/editor-editing-panel';
import { getElementLabel } from '@elementor/editor-elements';
import { type InteractionsHeaderProps } from '@elementor/editor-interactions';
import { type AngieAgentContext, type AngiePrompt } from '@elementor/editor-mcp';
import { getActiveBreakpoint } from '@elementor/editor-responsive';
import { type VariableFormHeaderProps } from '@elementor/editor-variables';

/*
 * Every entry point builds two parts:
 * - `prompt`: what the user sees in the chat input. Plain language, no IDs and no tool names.
 * - `agentContext`: sent hidden with the next message through the SDK. It carries the IDs,
 *   the editor (Classic or Atomic), and short instructions for the agent.
 * The Angie plugin cannot receive hidden context, so it gets both parts as one text.
 */

const BACKGROUND_PROP_KEY = 'background';

export type AngieEditor = 'atomic' | 'classic';

type Editor = AngieEditor;

type ControlHeaderPromptParams = Pick< ControlHeaderProps, 'controlType' | 'bind' | 'path' > & {
	elementId: string;
};

type SiteContentActiveDocumentPromptParams = {
	postId: number;
	postType: string;
	title: string;
};

const sanitizeAngiePromptQuotedLabel = ( label: string ): string =>
	label
		.replace( /[\r\n]+/g, ' ' )
		.trim()
		.replace( /"/g, "'" );

const hasNonEmptyString = ( value: unknown ): boolean => 'string' === typeof value && Boolean( value.trim() );

/**
 * Names the element by its type ("this Heading") so the visible prompt never shows an ID.
 *
 * @param elementId - The element the entry point belongs to.
 */
const describeElement = ( elementId?: string ): string => {
	if ( ! elementId ) {
		return 'this element';
	}

	try {
		return `this ${ getElementLabel( elementId ) }`;
	} catch {
		return 'this element';
	}
};

const humanizeKey = ( key: string ): string => key.replace( /[_-]+/g, ' ' ).trim();

const withContext = ( prompt: string, editor: Editor, context: AngieAgentContext ): AngiePrompt => ( {
	prompt,
	agentContext: { ...context, editor },
} );

/**
 * Atomic entry points leave the cursor after "I want to: " so the user finishes the request
 * in their own words. The prompt is not auto-submitted.
 *
 * @param scope   - One sentence the user sees, naming what the request is about.
 * @param context - The hidden agent context.
 */
const atomic = ( scope: string, context: AngieAgentContext ): AngiePrompt =>
	withContext( `${ scope }\n\nI want to: `, 'atomic', context );

/**
 * Classic entry points prefill a complete request the user can send as is or edit first.
 *
 * @param request - The request the user sees.
 * @param context - The hidden agent context.
 */
const classic = ( request: string, context: AngieAgentContext ): AngiePrompt =>
	withContext( request, 'classic', context );

/**
 * Agents may guess when a text read comes back empty, e.g. text that is still the widget's default value.
 *
 * @param what - What to read, e.g. "text".
 */
const readFirst = ( what: string ): string =>
	`Read the current ${ what } first. If it comes back empty or you can't read it, ask the user what it is instead of guessing.`;

/**
 * For styles, CSS, interactions and classes an empty read is a normal starting point, so the agent goes ahead.
 *
 * @param what - What to read, e.g. "custom CSS".
 */
const readAndKeep = ( what: string ): string => `Read the current ${ what } first and keep what's there.`;

/**
 * Classic entry points that need the user's input end open, like Atomic ones.
 *
 * @param scope - One sentence the user sees, naming what the request is about.
 */
const classicOpen = ( scope: string ): string => `${ scope }\n\nI want: `;

const IMAGE_APPROVAL = "Show the image and wait for the user's approval before importing it.";

const joinInstructions = ( ...lines: Array< string | false | undefined > ): string =>
	lines.filter( ( line ): line is string => Boolean( line ) ).join( '\n' );

const DEFAULT_BREAKPOINT = 'desktop';

/**
 * The editor can be on a smaller breakpoint than desktop. Without this the agent writes styles to desktop,
 * which applies to every screen size. Desktop needs no hint, so it is skipped.
 *
 * @param context          - The hidden agent context to add the active breakpoint to.
 * @param buildInstruction - Optional builder for the breakpoint instruction.
 */
const withActiveBreakpoint = (
	context: AngieAgentContext,
	buildInstruction: ( breakpoint: string ) => string = ( breakpoint ) =>
		`The editor is on the "${ breakpoint }" breakpoint. Unless the user names another screen size, write style changes to this breakpoint only: pass breakpoint "${ breakpoint }" to configure-element.`
): AngieAgentContext => {
	const activeBreakpoint = getActiveBreakpoint();

	if ( ! activeBreakpoint || DEFAULT_BREAKPOINT === activeBreakpoint ) {
		return context;
	}

	return {
		...context,
		activeBreakpoint,
		instructions: joinInstructions( context.instructions, buildInstruction( activeBreakpoint ) ),
	};
};

type AngiePromptBuilders = {
	backgroundImage: ( elementId: string ) => AngiePrompt;
	classManager: () => AngiePrompt;
	classSelector: ( elementId: string, classLabel: string ) => AngiePrompt;
	componentInstance: ( params: ComponentInstanceHeaderProps ) => AngiePrompt;
	componentsTab: () => AngiePrompt;
	controlHeader: ( params: ControlHeaderPromptParams ) => AngiePrompt | null;
	customCss: ( params: CustomCssHeaderProps ) => AngiePrompt;
	defaultStylesManager: ( tag?: string ) => AngiePrompt;
	image: ( elementId: string ) => AngiePrompt;
	interactions: ( params: InteractionsHeaderProps ) => AngiePrompt;
	namedImage: ( elementId: string, bind: string ) => AngiePrompt;
	siteContentActiveDocument: ( params: SiteContentActiveDocumentPromptParams ) => AngiePrompt;
	styleTab: ( params: StyleTabHeaderProps ) => AngiePrompt;
	text: ( elementId: string ) => AngiePrompt;
	variableForm: ( params: VariableFormHeaderProps ) => AngiePrompt;
	variablesManager: () => AngiePrompt;
};

export const ANGIE_PROMPTS: AngiePromptBuilders = {
	backgroundImage: ( elementId: string ) =>
		atomic(
			`Create or change the background image of ${ describeElement( elementId ) }.`,
			withActiveBreakpoint( {
				entryPoint: 'atomic-background-image',
				elementId,
				instructions: joinInstructions(
					'Change only the background image of this element. Keep its other background settings unless the user asks otherwise.',
					IMAGE_APPROVAL
				),
			} )
		),
	classManager: () =>
		atomic( 'Help me with my global classes.', {
			entryPoint: 'atomic-class-manager',
			instructions:
				'The user opened this from the class manager in the design system. A global class applies to every element that uses it, so say which elements a change affects.',
		} ),
	classSelector: ( elementId: string, classLabel: string ) => {
		const safeLabel = sanitizeAngiePromptQuotedLabel( classLabel );

		return atomic(
			`Edit the "${ safeLabel }" class on ${ describeElement( elementId ) }.`,
			withActiveBreakpoint(
				{
					entryPoint: 'atomic-class-selector',
					elementId,
					classLabel: safeLabel,
					instructions: joinInstructions(
						readAndKeep( 'class styles' ),
						'This is a global class: changing it changes every element that uses it. Make the change without asking first, then tell the user how many elements it affected, and offer to apply it to this element only instead.'
					),
				},
				( breakpoint ) =>
					`The editor is on the "${ breakpoint }" breakpoint. Unless the user names another screen size, write style changes to this breakpoint only: wrap them in @media(--${ breakpoint }) { ... }.`
			)
		);
	},
	componentInstance: ( { componentId, elementId }: ComponentInstanceHeaderProps ) =>
		atomic( 'Edit this component.', {
			entryPoint: 'atomic-component-instance',
			componentId,
			instanceElementId: elementId,
			instructions:
				'Editing the component changes every instance of it. If the user only wants to change this instance, change its overridable properties instead. If you change the component, tell the user how many instances and pages it affected.',
		} ),
	componentsTab: () =>
		atomic( 'Help me with my components.', {
			entryPoint: 'atomic-components-tab',
			instructions:
				'The user opened this from the Components panel. They may want to create, find, or edit a component. Editing a component changes every instance of it. Make the change without asking first, then tell the user how many instances and pages it affected, and offer to change only one instance instead.',
		} ),
	controlHeader: ( { elementId, controlType, bind, path }: ControlHeaderPromptParams ) => {
		if ( 'inline-editing' === controlType ) {
			return ANGIE_PROMPTS.text( elementId );
		}

		if ( 'image' === controlType && path.includes( BACKGROUND_PROP_KEY ) ) {
			return ANGIE_PROMPTS.backgroundImage( elementId );
		}

		if ( 'image' === controlType ) {
			if ( 'image' === bind ) {
				return ANGIE_PROMPTS.image( elementId );
			}

			return ANGIE_PROMPTS.namedImage( elementId, bind );
		}

		return null;
	},
	customCss: ( { elementId }: CustomCssHeaderProps ) =>
		atomic(
			`Edit the custom CSS of ${ describeElement( elementId ) }.`,
			withActiveBreakpoint( {
				entryPoint: 'atomic-custom-css',
				elementId,
				instructions: joinInstructions(
					readAndKeep( 'custom CSS' ),
					'Change only the custom CSS of this element.'
				),
			} )
		),
	defaultStylesManager: ( tag?: string ) => {
		const safeTag = tag ? sanitizeAngiePromptQuotedLabel( tag ) : '';

		return atomic( safeTag ? `Help me with the ${ safeTag } default style.` : 'Help me with my default styles.', {
			entryPoint: 'atomic-default-styles',
			tag: safeTag || undefined,
			instructions: joinInstructions(
				'The user opened this from default styles in the design system. A default style applies to every element of that type on the site.',
				safeTag && `Change the default style of the ${ safeTag } tag unless the user names another one.`,
				readAndKeep( 'default style' )
			),
		} );
	},
	image: ( elementId: string ) =>
		atomic( `Create or change the image in ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-image',
			elementId,
			instructions: joinInstructions( 'Change only the image of this element.', IMAGE_APPROVAL ),
		} ),
	interactions: ( { elementId }: InteractionsHeaderProps ) =>
		atomic( `Add or edit interactions on ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-interactions',
			elementId,
			instructions: joinInstructions(
				readAndKeep( 'interactions' ),
				'Change only the interactions of this element.'
			),
		} ),
	namedImage: ( elementId: string, bind: string ) => {
		const safeBind = sanitizeAngiePromptQuotedLabel( bind );
		const name = humanizeKey( safeBind );
		const imageName = /\bimage$/i.test( name ) ? name : `${ name } image`;

		return atomic( `Create or change the ${ imageName } in ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-image',
			elementId,
			imageProp: safeBind,
			instructions: joinInstructions( 'Change only this image property of the element.', IMAGE_APPROVAL ),
		} );
	},
	siteContentActiveDocument: ( { postId, postType, title }: SiteContentActiveDocumentPromptParams ) =>
		atomic( `Edit the ${ postType } "${ sanitizeAngiePromptQuotedLabel( title ) }".`, {
			entryPoint: 'atomic-site-content',
			postId,
			postType,
			instructions: 'The user opened this from the site content list. Work on this document only.',
		} ),
	styleTab: ( { elementId }: StyleTabHeaderProps ) =>
		atomic(
			`Edit the styles of ${ describeElement( elementId ) }.`,
			withActiveBreakpoint( {
				entryPoint: 'atomic-style-tab',
				elementId,
				instructions: joinInstructions(
					readAndKeep( 'styles' ),
					'Change only the local styles of this element. Do not change global classes or variables unless the user asks.'
				),
			} )
		),
	text: ( elementId: string ) =>
		atomic( `Edit the text in ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-text',
			elementId,
			instructions: joinInstructions(
				readFirst( 'text' ),
				'Change only the text of this element. Keep its styles and structure unless the user asks otherwise.'
			),
		} ),
	variableForm: ( { variableType, variableId, label }: VariableFormHeaderProps ) => {
		const safeLabel = label ? sanitizeAngiePromptQuotedLabel( label ) : '';
		const context: AngieAgentContext = {
			entryPoint: 'atomic-variable-form',
			variableType,
			variableId,
			instructions: 'A variable is used across the site: changing its value changes every place that uses it.',
		};

		if ( variableId && safeLabel ) {
			return atomic( `Edit the ${ variableType } variable "${ safeLabel }".`, context );
		}

		if ( safeLabel ) {
			return atomic( `Create a ${ variableType } variable named "${ safeLabel }".`, context );
		}

		return atomic( `Create a ${ variableType } variable.`, context );
	},
	variablesManager: () =>
		atomic( 'Help me with my design system variables.', {
			entryPoint: 'atomic-variables-manager',
			instructions:
				'The user opened this from the variables manager. A variable is used across the site: changing its value changes every place that uses it.',
		} ),
};

export const buildAngieSiteLogoPrompt = (): AngiePrompt =>
	classic( classicOpen( 'Create my site logo.' ), {
		entryPoint: 'classic-site-logo',
		instructions: joinInstructions(
			'Make it horizontal, about 350 × 100, with a transparent background. Base it on the site name and branding.',
			'1. Read the current site identity with v3-kit-site-identity (action "get"). Do not use update-elementor-kit-settings-colors-and-fonts.',
			'2. Create or pick the logo with the image agent. Do not use an MCP tool to generate images.',
			`3. ${ IMAGE_APPROVAL } After the user approves, import it with upload-media (consent: true) using a public HTTPS image URL.`,
			'4. Save it with v3-kit-site-identity (action "set"), patching { site_logo: { id, url } } from the upload result.',
			'Use no other write paths.'
		),
	} );

const FEATURED_IMAGE_CONTROL = 'post_featured_image';

export const buildAngieV3MediaPrompt = ( {
	elementId,
	controlName,
}: {
	elementId?: string;
	controlName?: string;
} ): AngiePrompt => {
	if ( FEATURED_IMAGE_CONTROL === controlName ) {
		return classic( classicOpen( 'Create a featured image for this page.' ), {
			entryPoint: 'classic-featured-image',
			controlName,
			instructions: joinInstructions(
				"This is the page's featured image in Page Settings, not an image inside an element. Base it on the page content.",
				'Create the image with the image agent.',
				IMAGE_APPROVAL,
				"Then set it as the page's featured image."
			),
		} );
	}

	return classic( classicOpen( `Create or replace the image in ${ describeElement( elementId ) }.` ), {
		entryPoint: 'classic-image',
		elementId,
		controlName,
		instructions: joinInstructions(
			'Change only this image control.',
			'1. Call v3-media-control with action "get" to check that this control can be changed. If it fails, tell the user and do not create or import an image.',
			'2. Create or pick the image with the image agent. Do not use an MCP tool to generate images.',
			`3. ${ IMAGE_APPROVAL } After the user approves, import it once with upload-media (consent: true) using a public HTTPS image URL.`,
			'4. Save it with v3-media-control action "set" and value { id, url } from the upload result. If it fails, retry with the same attachment and do not import the image again.',
			'Use no other write paths.'
		),
	} );
};

export const buildAngieV3ExcerptPrompt = ( {
	elementId,
	controlName,
	currentValue,
}: {
	elementId?: string;
	controlName?: string;
	currentValue?: unknown;
} ): AngiePrompt => {
	const hasValue = hasNonEmptyString( currentValue );

	return classic(
		hasValue ? 'Improve the excerpt for this page.' : 'Write an excerpt for this page based on its content.',
		{
			entryPoint: 'classic-excerpt',
			elementId,
			controlName,
			instructions: hasValue
				? joinInstructions( readFirst( 'excerpt' ), 'Then improve or rewrite it.' )
				: 'The excerpt control is empty. Write an excerpt based on the page content.',
		}
	);
};

const GENERIC_TEXT_CONTROL_NAMES = [ 'text', 'editor', 'title_text', 'description_text' ];

const describeTextField = ( controlName?: string ): string =>
	! controlName || GENERIC_TEXT_CONTROL_NAMES.includes( controlName )
		? 'text'
		: `${ humanizeKey( controlName ) } text`;

/*
 * Settings fields that belong to the page or the site, not to an element.
 */
const SETTINGS_TEXT_FIELDS: Record< string, { improve: string; write: string; hint: string } > = {
	post_title: {
		improve: 'Improve my page title.',
		write: 'Write a title for this page.',
		hint: 'This is the page title in Page Settings. Base it on the page content and keep it short.',
	},
	site_name: {
		improve: 'Improve my site name.',
		write: 'Write a name for my site.',
		hint: "This is the site name in Site Settings. Base suggestions on the site's content and branding.",
	},
	site_description: {
		improve: 'Improve my site description.',
		write: 'Write my site description.',
		hint: "This is the site description (tagline) in Site Settings. Base suggestions on the site's content and branding.",
	},
};

export const buildAngieV3TextPrompt = ( {
	elementId,
	controlName,
	controlType,
	currentValue,
}: {
	elementId?: string;
	controlName?: string;
	controlType?: string;
	currentValue?: unknown;
} ): AngiePrompt => {
	const hasValue = hasNonEmptyString( currentValue );
	const settingsField = controlName ? SETTINGS_TEXT_FIELDS[ controlName ] : undefined;
	const field = describeTextField( controlName );
	const element = describeElement( elementId );
	const elementRequest = hasValue
		? `Improve the ${ field } in ${ element }.`
		: `Write the ${ field } for ${ element }.`;
	const settingsRequest = settingsField && ( hasValue ? settingsField.improve : settingsField.write );

	return classic( settingsRequest || elementRequest, {
		entryPoint: 'classic-text',
		elementId,
		controlName,
		controlType,
		instructions: joinInstructions(
			settingsField?.hint,
			hasValue
				? joinInstructions(
						readFirst( 'text with v3-text-control' ),
						'Then improve, edit, change its tone, or translate it, as the user asks.'
				  )
				: 'The control is empty. Write new text for it.',
			'Use only v3-text-control to read or set this control value.'
		),
	} );
};

export const buildAngieV3AnimationPrompt = ( {
	elementId,
	controlName,
	animationType,
	motionSettingsSummary,
}: {
	elementId?: string;
	controlName?: string;
	animationType?: string;
	motionSettingsSummary?: string;
} ): AngiePrompt => {
	const scopeLabel = 'hover' === animationType ? 'hover' : 'entrance';

	return classic( classicOpen( `Change the ${ scopeLabel } animation of ${ describeElement( elementId ) }.` ), {
		entryPoint: 'classic-motion',
		elementId,
		controlName,
		animationType: scopeLabel,
		currentMotionSettings: motionSettingsSummary || 'Unavailable.',
		instructions:
			'Use v3-motion-effects with action "get" to inspect settings, then action "set" to apply all changes in one undo step. Use no other write paths.',
	} );
};

const CODE_LANGUAGE_LABELS: Record< string, string > = {
	css: 'CSS',
	html: 'HTML',
	javascript: 'JavaScript',
	js: 'JavaScript',
};

export const buildAngieV3CodePrompt = ( {
	elementId,
	controlName,
	controlType,
	language,
	currentValue,
}: {
	elementId?: string;
	controlName?: string;
	controlType?: string;
	language?: string;
	currentValue?: unknown;
} ): AngiePrompt => {
	const hasValue = hasNonEmptyString( currentValue );
	const languageLabel = language ? CODE_LANGUAGE_LABELS[ language.toLowerCase() ] ?? language : '';
	const code = languageLabel ? `${ languageLabel } code` : 'code';
	const element = describeElement( elementId );

	return classic( hasValue ? `Improve the ${ code } in ${ element }.` : `Write the ${ code } for ${ element }.`, {
		entryPoint: 'classic-code',
		elementId,
		controlName,
		controlType: controlType || 'code',
		language: language || 'unspecified',
		instructions: joinInstructions(
			hasValue
				? 'The control has code. Read it with v3-code-control action "get" before improving, editing, or replacing it, then save with action "set".'
				: 'The control is empty. Write new code and save it with v3-code-control action "set".',
			'Use only v3-code-control to read or set this control value.'
		),
	} );
};

export type AngieV3LayoutPromptMode = 'new-layout';

export type AngieV3LayoutPromptContext = {
	mode: AngieV3LayoutPromptMode;
	/** The editor the new layout is built in. Defaults to Classic. */
	editor?: Editor;
	documentType?: string;
	at?: number | null;
};

const POSITION_INSTRUCTIONS = {
	index: 'Insert it at canvas index insertAt.',
	end: 'Add it at the end of the page, after the last element.',
};

export const buildAngieV3LayoutPrompt = ( {
	editor = 'classic',
	documentType,
	at,
}: AngieV3LayoutPromptContext ): AngiePrompt => {
	const hasIndex = 'number' === typeof at;

	// A complete request in both editors; only the editor in the hidden context changes.
	return withContext( 'Build a new section here about: ', editor, {
		entryPoint: `${ editor }-new-layout`,
		documentType: documentType || 'unknown',
		insertAt: hasIndex ? at : undefined,
		instructions: hasIndex ? POSITION_INSTRUCTIONS.index : POSITION_INSTRUCTIONS.end,
	} );
};

export type AngieV3ConvertWidgetPromptContext = {
	elementId: string;
	widgetTitle?: string;
};

/**
 * Convert to atomic widget: Angie reads the classic widget with v3-widget-snapshot and saves an atomic
 * widget with the same content, look and behavior in My Elements. The prompt stays one line; the
 * snapshot tool's result carries the workflow.
 *
 * @param context
 * @param context.elementId
 * @param context.widgetTitle
 */
export const buildAngieV3ConvertWidgetPrompt = ( {
	elementId,
	widgetTitle,
}: AngieV3ConvertWidgetPromptContext ): string => {
	const name = widgetTitle ? sanitizeAngiePromptQuotedLabel( widgetTitle ) : 'widget';

	return `Convert the ${ name } (element ${ elementId }) to an atomic widget. Start with v3-widget-snapshot.`;
};
