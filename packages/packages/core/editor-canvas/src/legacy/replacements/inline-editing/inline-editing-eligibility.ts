import { getElementType, type V1Element } from '@elementor/editor-elements';
import {
	escapedHtmlPropTypeUtil,
	htmlV3PropTypeUtil,
	type PropType,
	stringPropTypeUtil,
} from '@elementor/editor-props';

import { isStructureLockInlineEditingAllowed } from '../../../structure-lock/inline-editing-gate';
import { INLINE_EDITING_PROPERTY_PER_TYPE } from './inline-editing-utils';

type InlineEditingEligibilityArgs = {
	rawValue: unknown;
	propTypeFromSchema: PropType | null;
};

const hasKey = ( propType: PropType ): propType is PropType & { key: unknown } => {
	return 'key' in propType;
};

const TEXT_PROP_TYPE_KEYS = new Set( [ escapedHtmlPropTypeUtil.key, htmlV3PropTypeUtil.key, stringPropTypeUtil.key ] );

const isCoreTextPropTypeKey = ( key: unknown ): boolean => {
	return ( TEXT_PROP_TYPE_KEYS as Set< unknown > ).has( key );
};

const isAllowedBySchema = ( propTypeFromSchema: PropType | null ): boolean => {
	if ( ! propTypeFromSchema ) {
		return false;
	}

	if ( hasKey( propTypeFromSchema ) && isCoreTextPropTypeKey( propTypeFromSchema.key ) ) {
		return true;
	}

	if ( propTypeFromSchema.kind !== 'union' ) {
		return false;
	}

	return [ ...TEXT_PROP_TYPE_KEYS ].some( ( key ) => propTypeFromSchema.prop_types[ key ] );
};

export const isInlineEditingAllowed = ( { rawValue, propTypeFromSchema }: InlineEditingEligibilityArgs ): boolean => {
	if ( rawValue === null || rawValue === undefined ) {
		return isAllowedBySchema( propTypeFromSchema );
	}

	return (
		escapedHtmlPropTypeUtil.isValid( rawValue ) ||
		htmlV3PropTypeUtil.isValid( rawValue ) ||
		stringPropTypeUtil.isValid( rawValue )
	);
};

export const isContainerInlineEditable = ( container: V1Element ): boolean => {
	const type = container.model.get( 'widgetType' ) ?? container.model.get( 'elType' );
	const settingKey = INLINE_EDITING_PROPERTY_PER_TYPE[ type ];

	if ( ! settingKey ) {
		return false;
	}

	return (
		isInlineEditingAllowed( {
			rawValue: container.settings.get( settingKey ),
			propTypeFromSchema: getElementType( type )?.propsSchema?.[ settingKey ] ?? null,
		} ) && isStructureLockInlineEditingAllowed( container, settingKey )
	);
};
