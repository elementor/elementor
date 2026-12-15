import { type ComponentInstanceHeaderProps } from '@elementor/editor-components';
import { type ControlHeaderProps } from '@elementor/editor-controls';
import { type CustomCssHeaderProps, type StyleTabHeaderProps } from '@elementor/editor-editing-panel';
import { type InteractionsHeaderProps } from '@elementor/editor-interactions';
import { type VariableFormHeaderProps } from '@elementor/editor-variables';

const BACKGROUND_PROP_KEY = 'background';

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

/**
 * Atomic entry points prefill a short scope line and leave the cursor after "I want to: "
 * so the user finishes the request in their own words. The prompt is not auto-submitted.
 *
 * @param scope - One sentence naming what the request is about.
 */
const withUserRequest = ( scope: string ): string => `${ scope }\n\nI want to: `;

const hasNonEmptyString = ( value: unknown ): boolean => 'string' === typeof value && Boolean( value.trim() );

type AngiePromptBuilders = {
	backgroundImage: ( elementId: string ) => string;
	classManager: () => string;
	classSelector: ( elementId: string, classLabel: string ) => string;
	componentInstance: ( params: ComponentInstanceHeaderProps ) => string;
	componentsTab: () => string;
	controlHeader: ( params: ControlHeaderPromptParams ) => string | null;
	customCss: ( params: CustomCssHeaderProps ) => string;
	defaultStylesManager: () => string;
	image: ( elementId: string ) => string;
	interactions: ( params: InteractionsHeaderProps ) => string;
	namedImage: ( elementId: string, bind: string ) => string;
	siteContentActiveDocument: ( params: SiteContentActiveDocumentPromptParams ) => string;
	styleTab: ( params: StyleTabHeaderProps ) => string;
	text: ( elementId: string ) => string;
	variableForm: ( params: VariableFormHeaderProps ) => string;
	variablesManager: () => string;
};

export const ANGIE_PROMPTS: AngiePromptBuilders = {
	backgroundImage: ( elementId: string ) =>
		withUserRequest( `Create or change the background image in element ${ elementId }.` ),
	classManager: () => withUserRequest( 'Edit global classes in the design system.' ),
	classSelector: ( elementId: string, classLabel: string ) =>
		withUserRequest( `Edit class "${ sanitizeAngiePromptQuotedLabel( classLabel ) }" on element ${ elementId }.` ),
	componentInstance: ( { componentId, elementId }: ComponentInstanceHeaderProps ) =>
		withUserRequest( `Edit component ${ componentId }, instance ${ elementId }.` ),
	componentsTab: () => withUserRequest( 'Work with my components.' ),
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
		withUserRequest( `Edit the custom CSS for element ${ elementId }.` ),
	defaultStylesManager: () => withUserRequest( 'Edit default styles in the design system.' ),
	image: ( elementId: string ) => withUserRequest( `Create or change the image in element ${ elementId }.` ),
	interactions: ( { elementId }: InteractionsHeaderProps ) =>
		withUserRequest( `Edit interactions on element ${ elementId }.` ),
	namedImage: ( elementId: string, bind: string ) =>
		withUserRequest(
			`Create or change image "${ sanitizeAngiePromptQuotedLabel( bind ) }" in element ${ elementId }.`
		),
	siteContentActiveDocument: ( { postId, postType, title }: SiteContentActiveDocumentPromptParams ) =>
		withUserRequest(
			`Edit ${ postType } "${ sanitizeAngiePromptQuotedLabel( title ) }" (document ID ${ postId }).`
		),
	styleTab: ( { elementId }: StyleTabHeaderProps ) => withUserRequest( `Edit the styles of element ${ elementId }.` ),
	text: ( elementId: string ) => withUserRequest( `Edit the text in element ${ elementId }.` ),
	variableForm: ( { variableType, variableId, label }: VariableFormHeaderProps ) => {
		const safeLabel = label ? sanitizeAngiePromptQuotedLabel( label ) : '';

		if ( variableId && safeLabel ) {
			return withUserRequest( `Edit ${ variableType } variable "${ safeLabel }".` );
		}

		if ( safeLabel ) {
			return withUserRequest( `Create a ${ variableType } variable named "${ safeLabel }".` );
		}

		return withUserRequest( `Create a ${ variableType } variable.` );
	},
	variablesManager: () => withUserRequest( 'Edit design system variables.' ),
};

export const buildAngieSiteLogoPrompt = (): string =>
	[
		'Update the site logo for the active kit.',
		[
			'1. Read the current site identity with v3-kit-site-identity (action "get"). Do not use update-elementor-kit-settings-colors-and-fonts.',
			'2. Create or pick the logo with the image agent. Do not use an MCP tool to generate images.',
			'3. After the user approves, import it with upload-media (consent: true) using a public HTTPS image URL.',
			'4. Save it with v3-kit-site-identity (action "set"), patching { site_logo: { id, url } } from the upload result.',
		].join( '\n' ),
		'Use no other write paths.',
	].join( '\n\n' );

export const buildAngieV3MediaPrompt = ( {
	elementId,
	controlName,
}: {
	elementId?: string;
	controlName?: string;
} ): string => `Create or replace the image for control "${ controlName }" on Classic element "${ elementId }".`;

export const buildAngieV3ExcerptPrompt = ( {
	elementId,
	controlName,
	currentValue,
}: {
	elementId?: string;
	controlName?: string;
	currentValue?: unknown;
} ): string =>
	[
		`Update the post excerpt control "${ controlName }" on Classic element "${ elementId }".`,
		hasNonEmptyString( currentValue )
			? 'Improve or rewrite the current excerpt.'
			: 'Write an excerpt based on the page content.',
	].join( '\n\n' );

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
} ): string =>
	[
		`Update the Classic ${ controlType } control "${ controlName }" on element "${ elementId }".`,
		hasNonEmptyString( currentValue )
			? 'The control has existing text. Improve, edit, change its tone, or translate it.'
			: 'The control is empty. Write new text for it.',
		'Use only v3-text-control to read or set this control value.',
	].join( '\n\n' );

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
} ): string => {
	const scopeLabel = 'hover' === animationType ? 'hover' : 'entrance';

	return [
		`Update ${ scopeLabel } motion on Classic element "${ elementId }" (control "${ controlName }").`,
		`Current motion settings:\n${ motionSettingsSummary || 'Unavailable.' }`,
		'Use v3-motion-effects with action "get" to inspect settings, then action "set" to apply all changes in one undo step. Use no other write paths.',
	].join( '\n\n' );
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
} ): string =>
	[
		[
			`Update the Classic ${ controlType || 'code' } control "${ controlName }" on element "${ elementId }".`,
			`Language: ${ language || 'unspecified' }`,
		].join( '\n' ),
		hasNonEmptyString( currentValue )
			? 'The control has existing code. Read it with v3-code-control action "get" before improving, editing, or replacing it, then save with action "set".'
			: 'The control is empty. Write new code and save it with v3-code-control action "set".',
		'Use only v3-code-control to read or set this control value.',
	].join( '\n\n' );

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

const joinLines = ( lines: Array< string | false | undefined > ): string =>
	lines.filter( ( line ): line is string => Boolean( line ) ).join( '\n' );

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
}: AngieV3LayoutPromptContext ): string => {
	const documentTypeLine = `Document type: ${ documentType || 'unknown' }`;
	const positionLine =
		'number' === typeof at
			? `Insertion position: canvas index ${ at }`
			: 'Insertion position: where the button was clicked';

	switch ( mode ) {
		case 'container-variation':
			return [
				`Create a layout variation for the Classic container "${ targetContainerId }"${
					targetElementTitle ? ` (${ targetElementTitle })` : ''
				}.`,
				joinLines( [
					documentTypeLine,
					positionLine,
					parentContainerId && `Parent container ID: ${ parentContainerId }`,
					replaceElementId &&
						`Replace element ID: ${ replaceElementId } (pass it to the layout tool as the replace/target ID)`,
				] ),
			].join( '\n\n' );
		case 'library-variation':
			return [
				libraryTemplateTitle
					? `Create a variation of the Template Library block "${ libraryTemplateTitle }" (${
							libraryTemplateId ?? 'unknown'
					  }).`
					: `Create a variation of Template Library block ${ libraryTemplateId ?? 'unknown' }.`,
				joinLines( [ documentTypeLine, positionLine ] ),
			].join( '\n\n' );
		case 'new-layout':
		default:
			return [ 'Build a new section.', joinLines( [ documentTypeLine, positionLine ] ) ].join( '\n\n' );
	}
};
