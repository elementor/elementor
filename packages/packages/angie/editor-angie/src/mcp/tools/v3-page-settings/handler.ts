import { applyDocumentElementSettings } from '../editor-api';
import { type MediaValue, normalizeMediaValue } from '../v3-media-control/handler';

const PAGE_SETTINGS_FIELDS = [ 'post_excerpt', 'post_featured_image', 'post_title' ] as const;

type PageSettingsField = ( typeof PAGE_SETTINGS_FIELDS )[ number ];

type ElementorContainer = {
	settings?: {
		controls?: Record< string, unknown >;
		get?: ( controlName: string ) => unknown;
	};
};

export type PageSettingsValues = {
	post_excerpt?: string;
	post_featured_image?: MediaValue;
	post_title?: string;
};

export type PageSettingsToolParams = {
	action: 'get' | 'set';
	patch?: PageSettingsValues;
};

type SetPageSettingsResult = PageSettingsValues & {
	success: true;
};

const getElementor = () =>
	(
		window as unknown as {
			elementor?: {
				documents?: {
					getCurrent?: () => { container?: ElementorContainer | null } | null | undefined;
				};
			};
		}
	 ).elementor;

const resolvePageContainer = (): ElementorContainer => {
	const container = getElementor()?.documents?.getCurrent?.()?.container;

	if ( ! container ) {
		throw new Error( 'The current document is not loaded in the editor.' );
	}

	return container;
};

const isFieldAvailable = ( container: ElementorContainer, field: PageSettingsField ): boolean =>
	Boolean( container.settings?.controls?.[ field ] );

const assertFieldsAvailable = ( container: ElementorContainer, fields: PageSettingsField[] ) => {
	const unavailable = fields.filter( ( field ) => ! isFieldAvailable( container, field ) );

	if ( unavailable.length ) {
		throw new Error( `The current document does not support: ${ unavailable.join( ', ' ) }.` );
	}
};

export const getPageSettings = (): PageSettingsValues => {
	const container = resolvePageContainer();
	const availableFields = PAGE_SETTINGS_FIELDS.filter( ( field ) => isFieldAvailable( container, field ) );

	return Object.fromEntries(
		availableFields.map( ( field ) => {
			const value = container.settings?.get?.( field );

			return [ field, 'post_featured_image' === field ? normalizeMediaValue( value ) : value ?? '' ];
		} )
	);
};

export const setPageSettings = async ( patch: PageSettingsValues ): Promise< SetPageSettingsResult > => {
	const fields = PAGE_SETTINGS_FIELDS.filter( ( field ) => undefined !== patch[ field ] );

	if ( ! fields.length ) {
		throw new Error( `patch must include at least one of: ${ PAGE_SETTINGS_FIELDS.join( ', ' ) }.` );
	}

	const container = resolvePageContainer();
	assertFieldsAvailable( container, fields );

	const settings: PageSettingsValues = Object.fromEntries( fields.map( ( field ) => [ field, patch[ field ] ] ) );

	await applyDocumentElementSettings( container, settings );

	return { success: true, ...settings };
};

export const handlePageSettingsTool = async ( {
	action,
	patch,
}: PageSettingsToolParams ): Promise< PageSettingsValues | SetPageSettingsResult > => {
	switch ( action ) {
		case 'get':
			return getPageSettings();
		case 'set':
			if ( ! patch ) {
				throw new Error( 'patch is required for set action.' );
			}

			return setPageSettings( patch );
		default:
			throw new Error( `Unknown action: ${ action as string }` );
	}
};
