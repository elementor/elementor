import { getWidgetsCache } from '@elementor/editor-elements';

import { hasV3Controls } from '../../../utils/element-data-util';
import {
	RESPONSIVE_SUFFIXES,
	UI_ONLY_CONTROL_TYPES,
	type V3Container,
	type V3ControlDefinition,
	type V3ControlsMap,
	type V3ElementConfigWindow,
} from './types';

export const getV3ElementControls = ( elementType: string, container?: V3Container | null ): V3ControlsMap | null => {
	if ( container?.controls && hasV3Controls( container.controls ) ) {
		return container.controls;
	}

	const cacheControls = getWidgetsCache()?.[ elementType ]?.controls as V3ControlsMap | undefined;
	if ( cacheControls && hasV3Controls( cacheControls ) ) {
		return cacheControls;
	}

	const windowControls = ( window as unknown as V3ElementConfigWindow )?.elementor?.config?.elements?.[ elementType ]
		?.controls;
	if ( windowControls && hasV3Controls( windowControls ) ) {
		return windowControls;
	}

	return null;
};

const getBaseControlName = ( name: string ): string | null => {
	for ( const suffix of RESPONSIVE_SUFFIXES ) {
		if ( name.endsWith( suffix ) ) {
			return name.slice( 0, -suffix.length );
		}
	}
	return null;
};

const buildSchemaProperty = ( control: V3ControlDefinition, responsive: boolean ): Record< string, unknown > => {
	const property: Record< string, unknown > = {
		type: control.type,
	};
	if ( control.label !== undefined ) {
		property.label = control.label;
	}
	if ( control.default !== undefined ) {
		property.default = control.default;
	}
	if ( control.options !== undefined ) {
		property.options = control.options;
	}
	if ( control.size_units !== undefined ) {
		property.size_units = control.size_units;
	}
	if ( responsive || control.responsive ) {
		property.responsive = true;
	}
	if ( control.fields ) {
		property.fields = Object.fromEntries(
			Object.entries( control.fields ).map( ( [ fieldName, fieldControl ] ) => [
				fieldName,
				buildSchemaProperty( fieldControl, false ),
			] )
		);
	}
	return property;
};

export const buildV3ControlsSchema = (
	elementType: string,
	controls?: V3ControlsMap | null
): Record< string, unknown > | null => {
	const resolved = controls ?? getV3ElementControls( elementType );
	if ( ! resolved ) {
		return null;
	}

	const responsiveBases = new Set< string >();
	for ( const name of Object.keys( resolved ) ) {
		const base = getBaseControlName( name );
		if ( base ) {
			responsiveBases.add( base );
		}
	}

	const properties: Record< string, unknown > = {};

	for ( const [ name, control ] of Object.entries( resolved ) ) {
		if ( ! control.type || UI_ONLY_CONTROL_TYPES.has( control.type ) ) {
			continue;
		}
		const baseName = getBaseControlName( name );
		if ( baseName && name !== baseName && resolved[ baseName ] ) {
			continue;
		}
		const isResponsive =
			responsiveBases.has( name ) || Boolean( control.responsive ) || Boolean( control.is_responsive );
		properties[ name ] = buildSchemaProperty( control, isResponsive );
	}

	if ( 0 === Object.keys( properties ).length ) {
		return null;
	}

	return {
		version: 'v3',
		elementType,
		properties,
	};
};
