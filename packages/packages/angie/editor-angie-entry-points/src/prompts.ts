import { type ComponentInstanceHeaderProps } from '@elementor/editor-components';
import { type ControlHeaderProps } from '@elementor/editor-controls';
import { type CustomCssHeaderProps, type StyleTabHeaderProps } from '@elementor/editor-editing-panel';
import { getElementLabel } from '@elementor/editor-elements';
import { type InteractionsHeaderProps } from '@elementor/editor-interactions';
import { type AngieAgentContext, type AngiePrompt } from '@elementor/editor-mcp';
import { type VariableFormHeaderProps } from '@elementor/editor-variables';

/*
 * Every entry point builds two parts:
 * - `prompt`: what the user sees in the chat input. Plain language, no IDs and no tool names.
 * - `agentContext`: sent hidden with the next message through the SDK. It carries the IDs,
 *   the editor (Classic or Atomic), and short instructions for the agent.
 * The Angie plugin cannot receive hidden context, so it gets both parts as one text.
 */

const BACKGROUND_PROP_KEY = 'background';

type Editor = 'atomic' | 'classic';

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
 * Agents may guess when a read comes back empty, e.g. text that is still the widget's default value.
 *
 * @param what - What to read, e.g. "text" or "custom CSS".
 */
const readFirst = ( what: string ): string =>
	`Read the current ${ what } first. If it comes back empty or you can't read it, ask the user what it is instead of guessing.`;

const joinInstructions = ( ...lines: Array< string | false | undefined > ): string =>
	lines.filter( ( line ): line is string => Boolean( line ) ).join( '\n' );

type AngiePromptBuilders = {
	backgroundImage: ( elementId: string ) => AngiePrompt;
	classManager: () => AngiePrompt;
	classSelector: ( elementId: string, classLabel: string ) => AngiePrompt;
	componentInstance: ( params: ComponentInstanceHeaderProps ) => AngiePrompt;
	componentsTab: () => AngiePrompt;
	controlHeader: ( params: ControlHeaderPromptParams ) => AngiePrompt | null;
	customCss: ( params: CustomCssHeaderProps ) => AngiePrompt;
	defaultStylesManager: () => AngiePrompt;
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
		atomic( `Create or change the background image of ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-background-image',
			elementId,
			instructions:
				'Change only the background image of this element. Keep its other background settings unless the user asks otherwise.',
		} ),
	classManager: () =>
		atomic( 'Help me with my global classes.', {
			entryPoint: 'atomic-class-manager',
			instructions:
				'The user opened this from the class manager in the design system. A global class applies to every element that uses it, so say which elements a change affects.',
		} ),
	classSelector: ( elementId: string, classLabel: string ) => {
		const safeLabel = sanitizeAngiePromptQuotedLabel( classLabel );

		return atomic( `Edit the "${ safeLabel }" class on ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-class-selector',
			elementId,
			classLabel: safeLabel,
			instructions: joinInstructions(
				readFirst( 'class styles' ),
				'This is a global class: changing it changes every element that uses it. Make the change without asking first, then tell the user how many elements it affected, and offer to apply it to this element only instead.'
			),
		} );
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
		atomic( `Edit the custom CSS of ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-custom-css',
			elementId,
			instructions: joinInstructions( readFirst( 'custom CSS' ), 'Change only the custom CSS of this element.' ),
		} ),
	defaultStylesManager: () =>
		atomic( 'Help me with my default styles.', {
			entryPoint: 'atomic-default-styles',
			instructions:
				'The user opened this from default styles in the design system. A default style applies to every element of that type on the site.',
		} ),
	image: ( elementId: string ) =>
		atomic( `Create or change the image in ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-image',
			elementId,
			instructions: 'Change only the image of this element.',
		} ),
	interactions: ( { elementId }: InteractionsHeaderProps ) =>
		atomic( `Add or edit interactions on ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-interactions',
			elementId,
			instructions: joinInstructions(
				readFirst( 'interactions' ),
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
			instructions: 'Change only this image property of the element.',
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
		atomic( `Edit the styles of ${ describeElement( elementId ) }.`, {
			entryPoint: 'atomic-style-tab',
			elementId,
			instructions: joinInstructions(
				readFirst( 'styles' ),
				'Change only the local styles of this element. Do not change global classes or variables unless the user asks.'
			),
		} ),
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
	classic( 'Create or update my site logo.', {
		entryPoint: 'classic-site-logo',
		instructions: joinInstructions(
			'1. Read the current site identity with v3-kit-site-identity (action "get"). Do not use update-elementor-kit-settings-colors-and-fonts.',
			'2. Create or pick the logo with the image agent. Do not use an MCP tool to generate images.',
			'3. After the user approves, import it with upload-media (consent: true) using a public HTTPS image URL.',
			'4. Save it with v3-kit-site-identity (action "set"), patching { site_logo: { id, url } } from the upload result.',
			'Use no other write paths.'
		),
	} );

export const buildAngieV3MediaPrompt = ( {
	elementId,
	controlName,
}: {
	elementId?: string;
	controlName?: string;
} ): AngiePrompt =>
	classic( `Create or replace the image in ${ describeElement( elementId ) }.`, {
		entryPoint: 'classic-image',
		elementId,
		controlName,
		instructions: 'Change only this image control. Create or pick the image with the image agent.',
	} );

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
	const field = describeTextField( controlName );
	const element = describeElement( elementId );

	return classic( hasValue ? `Improve the ${ field } in ${ element }.` : `Write the ${ field } for ${ element }.`, {
		entryPoint: 'classic-text',
		elementId,
		controlName,
		controlType,
		instructions: joinInstructions(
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

	return classic( `Change the ${ scopeLabel } animation of ${ describeElement( elementId ) }.`, {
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

export type AngieV3LayoutPromptMode = 'new-layout' | 'container-variation' | 'library-variation';

export type AngieV3LayoutPromptContext = {
	mode: AngieV3LayoutPromptMode;
	documentType?: string;
	at?: number | null;
	targetContainerId?: string;
	parentContainerId?: string;
	replaceElementId?: string;
	targetElementTitle?: string;
	libraryTemplateId?: string | number;
	libraryTemplateTitle?: string;
};

const POSITION_INSTRUCTIONS = {
	index: 'Insert it at canvas index insertAt.',
	end: 'Add it at the end of the page, after the last element.',
};

export const buildAngieV3LayoutPrompt = ( {
	mode,
	documentType,
	at,
	targetContainerId,
	parentContainerId,
	replaceElementId,
	targetElementTitle,
	libraryTemplateId,
	libraryTemplateTitle,
}: AngieV3LayoutPromptContext ): AngiePrompt => {
	const hasIndex = 'number' === typeof at;
	const placement = {
		documentType: documentType || 'unknown',
		insertAt: hasIndex ? at : undefined,
	};
	const positionInstruction = hasIndex ? POSITION_INSTRUCTIONS.index : POSITION_INSTRUCTIONS.end;

	switch ( mode ) {
		case 'container-variation':
			return classic(
				targetElementTitle
					? `Create a layout variation of the "${ sanitizeAngiePromptQuotedLabel(
							targetElementTitle
					  ) }" container.`
					: 'Create a layout variation of this container.',
				{
					entryPoint: 'classic-container-variation',
					...placement,
					targetContainerId,
					parentContainerId,
					replaceElementId,
					instructions: replaceElementId
						? 'Replace this container with the variation. Pass replaceElementId to the layout tool as the replace/target ID.'
						: joinInstructions(
								hasIndex ? POSITION_INSTRUCTIONS.index : 'Add it right after this container.'
						  ),
				}
			);
		case 'library-variation':
			return classic(
				libraryTemplateTitle
					? `Create a variation of the "${ sanitizeAngiePromptQuotedLabel(
							libraryTemplateTitle
					  ) }" block from the Template Library.`
					: 'Create a variation of this block from the Template Library.',
				{
					entryPoint: 'classic-library-variation',
					...placement,
					libraryTemplateId: libraryTemplateId ?? 'unknown',
					instructions: positionInstruction,
				}
			);
		case 'new-layout':
		default:
			return classic( 'Build a new section here about: ', {
				entryPoint: 'classic-new-layout',
				...placement,
				instructions: positionInstruction,
			} );
	}
};
