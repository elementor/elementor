import {
	createElementStyle,
	getWidgetsCache,
	updateElementSettings,
	updateElementStyle,
} from '@elementor/editor-elements';
import { getPropSchemaFromCache, type PropValue, Schema, type TransformablePropValue } from '@elementor/editor-props';
import { getBreakpoints } from '@elementor/editor-responsive';
import {
	type CustomCss,
	getStylesSchema,
	getVariantByMeta,
	type StyleDefinitionVariant,
} from '@elementor/editor-styles';
import { ELEMENTS_STYLES_RESERVED_LABEL } from '@elementor/editor-styles-repository';
import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';
import { type Utils as IUtils } from '@elementor/editor-variables';
import { type z } from '@elementor/schema';

import {
	findLocalStyle,
	LOCAL_STYLE_CLASSES_PROP,
	LOCAL_STYLE_META,
	undoableLocalStyleWrite,
} from '../../style-commands/undoable-actions/local-style-write';
import { mergeCustomCssText, readStoredCustomCssText } from './merge-custom-css';
import { resolveCanonicalPropName } from './resolve-canonical-prop-name';
import { DYNAMIC_PROP_TYPE_KEY, dynamicTagLLMResolver } from './resolve-dynamic-tag';

// TODO: see https://elementor.atlassian.net/browse/ED-22513 for better cross-module access
type XElementor = z.infer< z.ZodAny >;

export class UnsupportedPropertyError extends Error {
	public readonly elementType: string;
	public readonly propertyName: string;

	constructor( elementType: string, propertyName: string, availableProperties: string[] ) {
		super(
			`Property "${ propertyName }" does not exist on element type "${ elementType }". Available properties are: ${ availableProperties.join(
				', '
			) }`
		);
		this.name = 'UnsupportedPropertyError';
		this.elementType = elementType;
		this.propertyName = propertyName;
	}
}

type CustomCssWriteMode = 'replace' | 'merge-with-stored';
type OwnParams = {
	elementId: string;
	elementType: string;
	propertyName: string;
	propertyValue: string | PropValue | TransformablePropValue< string, unknown >;
	customCssWriteMode?: CustomCssWriteMode;
	breakpoint?: string;
};

export function resolvePropValue( value: unknown, forceKey?: string ): PropValue {
	// TODO: see https://elementor.atlassian.net/browse/ED-22513 for better cross-module access
	const Utils = ( ( ( window as XElementor ).elementorV2 as XElementor ).editorVariables as XElementor )
		.Utils as typeof IUtils;
	return Schema.adjustLlmPropValueSchema( value as PropValue, {
		forceKey,
		transformers: {
			...Utils.globalVariablesLLMResolvers,
			[ DYNAMIC_PROP_TYPE_KEY ]: dynamicTagLLMResolver,
		},
	} );
}

export const resolveLocalStyleMeta = ( breakpoint?: string ) => {
	if ( ! breakpoint || breakpoint === LOCAL_STYLE_META.breakpoint ) {
		return LOCAL_STYLE_META;
	}

	const enabledBreakpoints = getBreakpoints().map( ( { id } ) => id );

	if ( ! enabledBreakpoints.some( ( id ) => id === breakpoint ) ) {
		throw new Error(
			`Unknown or disabled breakpoint "${ breakpoint }". Available: ${ enabledBreakpoints.join( ', ' ) }`
		);
	}

	return { ...LOCAL_STYLE_META, breakpoint: breakpoint as StyleDefinitionVariant[ 'meta' ][ 'breakpoint' ] };
};

/*
 * This function expects a PropValue bag for updating an element.
 * Also, it supports updating styles "on-the-way" by checking for "_styles" property with PropValue bag that fits the common style schema.
 */
export const doUpdateElementProperty = ( params: OwnParams ) => {
	const { elementId, propertyValue, elementType, customCssWriteMode = 'replace' } = params;
	const propertyName =
		params.propertyName === '_styles'
			? params.propertyName
			: resolveCanonicalPropName( elementType, params.propertyName );
	if ( propertyName === '_styles' ) {
		const localStyleMeta = resolveLocalStyleMeta( params.breakpoint );
		const propertyMapValue = propertyValue as Record< string, PropValue >;
		const styleSchema = getStylesSchema();
		const transformedStyleValues = Object.fromEntries(
			Object.entries( propertyMapValue ).map( ( [ key, val ] ) => {
				if ( key === 'custom_css' ) {
					return [ key, val ];
				}
				const { key: propKey, kind } = styleSchema?.[ key ] || {};
				if ( ! propKey && kind !== 'union' ) {
					throw new Error( `_styles property ${ key } is not supported.` );
				}
				if ( val === null ) {
					return [ key, null ];
				}
				return [ key, resolvePropValue( val, propKey ) ];
			} )
		);
		const localStyle = findLocalStyle( elementId );
		const existingCustomCssText = localStyle
			? readStoredCustomCssText( getVariantByMeta( localStyle, localStyleMeta )?.custom_css?.raw )
			: '';
		let customCss: CustomCss | undefined;
		Object.keys( propertyMapValue as Record< string, unknown > ).forEach( ( stylePropName ) => {
			const propertyRawSchema = styleSchema[ stylePropName ];
			if ( stylePropName === 'custom_css' ) {
				let customCssValue = propertyMapValue[ stylePropName ] as Record< string, unknown > | string;
				if ( typeof customCssValue === 'object' && customCssValue && customCssValue.value ) {
					customCssValue = String( customCssValue.value );
				}
				if ( ! customCssValue ) {
					customCssValue = '';
				}
				const customCssText =
					customCssWriteMode === 'merge-with-stored'
						? mergeCustomCssText( existingCustomCssText, customCssValue as string )
						: String( customCssValue );
				if ( customCssText ) {
					customCss = {
						raw: btoa( customCssText ),
					};
				} else {
					customCss = { raw: btoa( '' ) };
				}
				return;
			}
			const isSupported = !! propertyRawSchema;
			if ( ! isSupported ) {
				throw new Error( `Style property ${ stylePropName } is not supported.` );
			}
			if ( propertyRawSchema.kind === 'plain' ) {
				if ( typeof ( propertyMapValue as Record< string, unknown > )[ stylePropName ] !== 'object' ) {
					const propUtil = getPropSchemaFromCache( propertyRawSchema.key );
					if ( propUtil ) {
						const plainValue = propUtil.create( propertyMapValue[ stylePropName ] );
						propertyMapValue[ stylePropName ] = plainValue;
					}
				}
			}
		} );
		delete transformedStyleValues.custom_css;
		undoableLocalStyleWrite( {
			elementId,
			meta: localStyleMeta,
			write: ( styleId ) => {
				if ( ! localStyle ) {
					return createElementStyle( {
						styleId,
						elementId,
						...( typeof customCss !== 'undefined' ? { custom_css: customCss } : {} ),
						classesProp: LOCAL_STYLE_CLASSES_PROP,
						label: ELEMENTS_STYLES_RESERVED_LABEL,
						meta: localStyleMeta,
						props: {
							...transformedStyleValues,
						},
					} );
				}

				updateElementStyle( {
					elementId,
					styleId: localStyle.id,
					meta: localStyleMeta,
					...( typeof customCss !== 'undefined' ? { custom_css: customCss } : {} ),
					props: {
						...transformedStyleValues,
					},
				} );

				return undefined;
			},
		} );
		return;
	}

	const elementPropSchema = getWidgetsCache()?.[ elementType ]?.atomic_props_schema;
	if ( ! elementPropSchema ) {
		throw new Error( `No prop schema found for element type: ${ elementType }` );
	}
	if ( ! elementPropSchema[ propertyName ] ) {
		throw new UnsupportedPropertyError( elementType, propertyName, Object.keys( elementPropSchema ) );
	}
	const propKey = elementPropSchema[ propertyName ].key;
	const value = resolvePropValue( propertyValue, propKey );
	const { valid, jsonSchema, errorMessages } = Schema.validatePropValue(
		elementPropSchema[ propertyName ],
		propertyValue
	);
	if ( ! valid ) {
		throw new Error(
			`Invalid PropValue for "${ propertyName }" on elementId: ${ elementId }. PropKey: ${ propKey }, PropValue: ${ JSON.stringify(
				propertyValue
			) }\n${ errorMessages }\nExpected Schema: ${ jsonSchema }`
		);
	}
	updateElementSettings( {
		id: elementId,
		props: {
			[ propertyName ]: value,
		},
		withHistory: true,
	} );
	runCommandSync( 'document/save/set-is-modified', { status: true }, { internal: true } );
};
