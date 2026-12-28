import { applyDocumentElementSettings } from '../editor-api';

const TOOL_NAME = 'v3-media-control';
const MEDIA_CONTROL_TYPE = 'media';
const IMAGE_MEDIA_TYPE = 'image';
const LIBRARY_SOURCE = 'library';

export type MediaValue = {
	id: number;
	url: string;
};

type ElementorControl = {
	type?: string;
	media_type?: string;
	media_types?: string[];
	default?: {
		size?: string;
	};
	ai?: {
		active?: boolean;
	};
};

type ElementorContainer = {
	model: unknown;
	settings?: {
		controls?: Record< string, ElementorControl >;
		get?: ( controlName: string ) => unknown;
	};
};

type MediaControlResult = {
	elementId: string;
	controlName: string;
	controlType: typeof MEDIA_CONTROL_TYPE;
	value: MediaValue;
};

type SetMediaControlResult = MediaControlResult & {
	success: true;
};

export type MediaControlToolParams = {
	action: 'get' | 'set';
	elementId: string;
	controlName: string;
	value?: MediaValue;
};

const getElementor = () =>
	(
		window as unknown as {
			elementor?: {
				getContainer?: ( id: string ) => ElementorContainer | null | undefined;
				helpers?: { isAtomicWidget?: ( model: unknown ) => boolean };
			};
		}
	 ).elementor;

const isImageControl = ( control: ElementorControl ): boolean => {
	const mediaTypes = control.media_type ? [ control.media_type ] : control.media_types;

	return MEDIA_CONTROL_TYPE === control.type && Boolean( mediaTypes?.includes( IMAGE_MEDIA_TYPE ) );
};

const hasDynamicValue = ( container: ElementorContainer, controlName: string ): boolean => {
	const dynamicSettings = container.settings?.get?.( '__dynamic__' ) as Record< string, unknown > | undefined;

	return Boolean( dynamicSettings?.[ controlName ] );
};

export const normalizeMediaValue = ( value: unknown ): MediaValue => {
	const { id, url } = ( value ?? {} ) as { id?: number | string; url?: string };

	return { id: Number( id ) || 0, url: url ?? '' };
};

export const resolveMediaControl = ( elementId: string, controlName: string ) => {
	const elementor = getElementor();

	if ( ! elementor?.getContainer ) {
		throw new Error( 'Elementor editor is not available.' );
	}

	const container = elementor.getContainer( elementId );

	if ( ! container ) {
		throw new Error( `Element with ID ${ elementId } not found.` );
	}

	if ( elementor.helpers?.isAtomicWidget?.( container.model ) ) {
		throw new Error( `Element "${ elementId }" is an atomic element and is not supported by ${ TOOL_NAME }.` );
	}

	const control = container.settings?.controls?.[ controlName ];

	if ( ! control ) {
		throw new Error( `Control "${ controlName }" not found on element ${ elementId }.` );
	}

	if ( ! isImageControl( control ) ) {
		throw new Error( `Control "${ controlName }" type "${ control.type }" is not a V3 image control.` );
	}

	if ( false === control.ai?.active ) {
		throw new Error( `Control "${ controlName }" does not have AI media support enabled.` );
	}

	if ( hasDynamicValue( container, controlName ) ) {
		throw new Error( `Control "${ controlName }" uses a dynamic tag, which overrides any image set on it.` );
	}

	return { container, control };
};

export const getMediaControlValue = ( {
	elementId,
	controlName,
}: {
	elementId: string;
	controlName: string;
} ): MediaControlResult => {
	const { container } = resolveMediaControl( elementId, controlName );

	return {
		elementId,
		controlName,
		controlType: MEDIA_CONTROL_TYPE,
		value: normalizeMediaValue( container.settings?.get?.( controlName ) ),
	};
};

export const setMediaControlValue = async ( {
	elementId,
	controlName,
	value: { id, url },
}: {
	elementId: string;
	controlName: string;
	value: MediaValue;
} ): Promise< SetMediaControlResult > => {
	const { container, control } = resolveMediaControl( elementId, controlName );

	await applyDocumentElementSettings( container, {
		[ controlName ]: {
			id,
			url,
			size: control.default?.size ?? '',
			source: LIBRARY_SOURCE,
		},
	} );

	return {
		success: true,
		elementId,
		controlName,
		controlType: MEDIA_CONTROL_TYPE,
		value: { id, url },
	};
};

export const handleMediaControlTool = async (
	params: MediaControlToolParams
): Promise< MediaControlResult | SetMediaControlResult > => {
	const { action, elementId, controlName, value } = params;

	if ( ! elementId || ! controlName ) {
		throw new Error( 'elementId and controlName are required.' );
	}

	switch ( action ) {
		case 'get':
			return getMediaControlValue( { elementId, controlName } );
		case 'set':
			if ( ! value?.id || ! value.url ) {
				throw new Error( 'value with id and url is required for set action.' );
			}

			return setMediaControlValue( { elementId, controlName, value } );
		default:
			throw new Error( `Unknown action: ${ action as string }` );
	}
};
