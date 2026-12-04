import { type LegacyModel, type LegacyWindow } from '../legacy/types';

type ModelProps = {
	id: string;
	elType?: string;
	interactions?: unknown;
	styles?: Record< string, unknown >;
	settings?: Record< string, unknown >;
	children?: LegacyModel[];
};

export const createModel = ( {
	id,
	elType = 'widget',
	interactions,
	styles,
	settings = {},
	children = [],
}: ModelProps ) => {
	const props: Record< string, unknown > = {
		id,
		elType,
		interactions,
		styles,
		settings: { attributes: settings },
		elements: { models: children },
	};

	return { get: ( key: string ) => props[ key ] } as LegacyModel;
};

export const createRoot = ( children: LegacyModel[] ) => createModel( { id: 'document', elType: '', children } );

export const encode = ( value: string ) => btoa( value );

export const customCssStyle = ( id: string, css: string ) => ( {
	id,
	variants: [ { custom_css: { raw: encode( css ) } } ],
} );

type SetupOptions = {
	isCustomCssAvailable?: boolean;
	preferences?: Record< string, unknown >;
};

export const setupLegacyWindow = ( { isCustomCssAvailable = true, preferences = {} }: SetupOptions = {} ) => {
	const preferenceValues = { ...preferences };
	const preferencesModel = {
		get: ( key: string ) => preferenceValues[ key ],
		set: jest.fn( ( key: string, value: unknown ) => {
			preferenceValues[ key ] = value;
		} ),
		on: jest.fn(),
		off: jest.fn(),
	};

	( window as LegacyWindow ).elementor = {
		helpers: { isAtomicWidget: ( model: LegacyModel ) => 'widget' === model.get( 'elType' ) },
		config: { elements: {}, structureIndications: { isCustomCssAvailable } },
		settings: { editorPreferences: { model: preferencesModel } },
	};

	return { preferencesModel };
};

export const resetLegacyWindow = () => {
	delete ( window as LegacyWindow ).elementor;
};
