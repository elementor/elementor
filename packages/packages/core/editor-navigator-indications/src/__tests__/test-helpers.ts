import { type LegacyModel } from '../legacy/types';

type ModelProps = {
	id?: string;
	elType?: string;
	widgetType?: string;
	interactions?: unknown;
	styles?: Record< string, unknown >;
	settings?: Record< string, unknown >;
};

export const createModel = ( {
	id = 'element-1',
	elType = 'widget',
	widgetType = 'e-heading',
	interactions,
	styles,
	settings = {},
}: ModelProps = {} ) => {
	const props: Record< string, unknown > = {
		id,
		elType,
		widgetType,
		interactions,
		styles,
		settings: { attributes: settings },
	};

	return { get: ( key: string ) => props[ key ] } as LegacyModel;
};

export const customCssStyle = ( id: string, css: string ) => ( {
	id,
	variants: [ { custom_css: { raw: btoa( css ) } } ],
} );
