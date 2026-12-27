import { DEFAULT_UNIT, parseCssDimensions, parseCssGaps, parseCssSize } from './css-value-parsers';
import { RESPONSIVE_SUFFIXES, UI_ONLY_CONTROL_TYPES, type V3ControlDefinition, type V3ControlsMap } from './types';

export const resolveV3Control = ( key: string, controls: V3ControlsMap ): V3ControlDefinition | undefined => {
	const direct = controls[ key ];
	if ( direct ) {
		return direct;
	}
	for ( const suffix of RESPONSIVE_SUFFIXES ) {
		if ( ! key.endsWith( suffix ) ) {
			continue;
		}
		const baseKey = key.slice( 0, -suffix.length );
		const base = controls[ baseKey ];
		if ( base && base.type && ! UI_ONLY_CONTROL_TYPES.has( base.type ) ) {
			return base;
		}
	}
	return undefined;
};

const getEmptyValueForControlType = ( type?: string ): unknown => {
	switch ( type ) {
		case 'slider':
			return { size: '', unit: DEFAULT_UNIT };
		case 'number':
			return '';
		case 'dimensions':
			return { top: '', right: '', bottom: '', left: '', unit: DEFAULT_UNIT, isLinked: true };
		case 'gaps':
			return { row: '', column: '', unit: DEFAULT_UNIT, isLinked: true };
		case 'url':
			return { url: '', is_external: false, nofollow: false };
		case 'media':
			return { id: '', url: '' };
		case 'icons':
			return { value: '', library: '' };
		case 'repeater':
			return [];
		default:
			return '';
	}
};

const generateRepeaterItemId = (): string => {
	return Math.random().toString( 36 ).slice( 2, 9 );
};

const normalizeSliderValue = (
	key: string,
	rawValue: unknown,
	control: V3ControlDefinition,
	warnings: string[]
): unknown | undefined => {
	const defaultSlider = control.default as { unit?: string } | undefined;
	const fallbackUnit = defaultSlider?.unit ?? control.size_units?.[ 0 ] ?? DEFAULT_UNIT;

	if ( rawValue && 'object' === typeof rawValue && 'size' in ( rawValue as object ) ) {
		const obj = rawValue as { size?: unknown; unit?: string };
		const unit = obj.unit ?? fallbackUnit;
		if ( '' === obj.size ) {
			return { size: '', unit };
		}
		if ( 'number' === typeof obj.size && Number.isFinite( obj.size ) ) {
			return { size: obj.size, unit };
		}
		if ( 'string' === typeof obj.size ) {
			const parsed = parseCssSize( obj.size, unit );
			if ( parsed ) {
				return { size: parsed.size, unit: obj.unit ?? parsed.unit };
			}
		}
		warnings.push( `Skipped invalid slider value for "${ key }".` );
		return undefined;
	}
	if ( 'number' === typeof rawValue && Number.isFinite( rawValue ) ) {
		return {
			size: rawValue,
			unit: fallbackUnit,
		};
	}
	if ( 'string' === typeof rawValue ) {
		const parsed = parseCssSize( rawValue, control.size_units?.[ 0 ] ?? DEFAULT_UNIT );
		if ( parsed ) {
			return { size: parsed.size, unit: parsed.unit };
		}
	}
	warnings.push( `Skipped invalid slider value for "${ key }".` );
	return undefined;
};

const normalizeDimensionsValue = ( key: string, rawValue: unknown, warnings: string[] ): unknown | undefined => {
	if ( rawValue && 'object' === typeof rawValue ) {
		const obj = rawValue as Record< string, unknown >;
		return {
			top: String( obj.top ?? '' ),
			right: String( obj.right ?? '' ),
			bottom: String( obj.bottom ?? '' ),
			left: String( obj.left ?? '' ),
			unit: String( obj.unit ?? DEFAULT_UNIT ),
			isLinked: Boolean( obj.isLinked ?? false ),
		};
	}
	if ( 'string' === typeof rawValue ) {
		const parsed = parseCssDimensions( rawValue );
		if ( parsed ) {
			return parsed;
		}
	}
	if ( 'number' === typeof rawValue && Number.isFinite( rawValue ) ) {
		const side = String( rawValue );
		return { top: side, right: side, bottom: side, left: side, unit: DEFAULT_UNIT, isLinked: true };
	}
	warnings.push( `Skipped invalid dimensions value for "${ key }".` );
	return undefined;
};

const normalizeGapsValue = ( key: string, rawValue: unknown, warnings: string[] ): unknown | undefined => {
	if ( rawValue && 'object' === typeof rawValue ) {
		const obj = rawValue as Record< string, unknown >;
		return {
			row: String( obj.row ?? '' ),
			column: String( obj.column ?? '' ),
			unit: String( obj.unit ?? DEFAULT_UNIT ),
			isLinked: Boolean( obj.isLinked ?? false ),
		};
	}
	if ( 'string' === typeof rawValue ) {
		const parsed = parseCssGaps( rawValue );
		if ( parsed ) {
			return parsed;
		}
	}
	if ( 'number' === typeof rawValue && Number.isFinite( rawValue ) ) {
		const row = String( rawValue );
		return { row, column: row, unit: DEFAULT_UNIT, isLinked: true };
	}
	warnings.push( `Skipped invalid gaps value for "${ key }".` );
	return undefined;
};

const normalizeRepeaterItem = (
	item: Record< string, unknown >,
	fields: Record< string, V3ControlDefinition > | undefined,
	warnings: string[],
	index: number
): Record< string, unknown > => {
	const normalized: Record< string, unknown > = {};
	const knownKeys = new Set( Object.keys( fields ?? {} ) );

	for ( const [ itemKey, itemValue ] of Object.entries( item ) ) {
		if ( ! knownKeys.has( itemKey ) ) {
			if ( '_id' !== itemKey ) {
				warnings.push( `Passed through unknown repeater item key "${ itemKey }" at index ${ index }.` );
			}
			normalized[ itemKey ] = itemValue;
			continue;
		}
		if ( ! fields ) {
			continue;
		}
		const fieldControl = fields[ itemKey ];
		if ( ! fieldControl ) {
			continue;
		}
		const { settings, warnings: fieldWarnings } = normalizeV3Props(
			{ [ itemKey ]: itemValue },
			{ [ itemKey ]: fieldControl }
		);
		warnings.push( ...fieldWarnings );
		if ( itemKey in settings ) {
			normalized[ itemKey ] = settings[ itemKey ];
		}
	}

	if ( ! normalized._id ) {
		normalized._id = generateRepeaterItemId();
	}
	return normalized;
};

export const normalizeV3Props = (
	props: Record< string, unknown >,
	controls: V3ControlsMap
): { settings: Record< string, unknown >; warnings: string[] } => {
	const settings: Record< string, unknown > = {};
	const warnings: string[] = [];

	for ( const [ key, rawValue ] of Object.entries( props ) ) {
		const control = resolveV3Control( key, controls );
		if ( ! control ) {
			warnings.push( `Skipped unknown V3 control "${ key }".` );
			continue;
		}
		if ( control.type && UI_ONLY_CONTROL_TYPES.has( control.type ) ) {
			warnings.push( `Skipped UI-only V3 control "${ key }" (type "${ control.type }").` );
			continue;
		}

		if ( null === rawValue ) {
			settings[ key ] =
				control.default !== undefined ? control.default : getEmptyValueForControlType( control.type );
			continue;
		}

		const type = control.type ?? 'text';
		let normalized: unknown | undefined;

		switch ( type ) {
			case 'text':
			case 'textarea':
			case 'wysiwyg':
			case 'code':
			case 'hidden':
			case 'color':
			case 'font':
			case 'animation':
			case 'hover_animation':
			case 'exit_animation': {
				normalized = String( rawValue );
				break;
			}
			case 'choose':
			case 'select': {
				const strVal = String( rawValue );
				normalized = strVal;
				const options = control.options;
				if (
					options &&
					'object' === typeof options &&
					Object.keys( options ).length > 0 &&
					strVal &&
					! Object.prototype.hasOwnProperty.call( options, strVal )
				) {
					warnings.push( `Value "${ strVal }" is not listed in options for "${ key }".` );
				}
				break;
			}
			case 'select2': {
				if ( control.multiple ) {
					if ( Array.isArray( rawValue ) ) {
						normalized = rawValue.map( ( val ) => String( val ) );
					} else {
						normalized = [ String( rawValue ) ];
					}
				} else {
					normalized = String( rawValue );
				}
				break;
			}
			case 'number': {
				const isInvalidNumberInput =
					'boolean' === typeof rawValue || ( 'string' === typeof rawValue && '' === rawValue.trim() );
				const num = isInvalidNumberInput ? Number.NaN : Number( rawValue );
				if ( Number.isFinite( num ) ) {
					normalized = num;
				} else {
					warnings.push( `Skipped invalid number value for "${ key }".` );
				}
				break;
			}
			case 'switcher': {
				if ( 'boolean' === typeof rawValue ) {
					normalized = rawValue ? control.return_value ?? 'yes' : '';
				} else if ( 'yes' === rawValue || '' === rawValue || rawValue === control.return_value ) {
					normalized = rawValue;
				} else {
					normalized = String( rawValue );
				}
				break;
			}
			case 'slider':
				normalized = normalizeSliderValue( key, rawValue, control, warnings );
				break;
			case 'dimensions':
				normalized = normalizeDimensionsValue( key, rawValue, warnings );
				break;
			case 'gaps':
				normalized = normalizeGapsValue( key, rawValue, warnings );
				break;
			case 'url': {
				if ( rawValue && 'object' === typeof rawValue ) {
					const obj = rawValue as Record< string, unknown >;
					normalized = {
						url: String( obj.url ?? '' ),
						is_external: Boolean( obj.is_external ?? false ),
						nofollow: Boolean( obj.nofollow ?? false ),
						...( obj.custom_attributes !== undefined ? { custom_attributes: obj.custom_attributes } : {} ),
					};
				} else {
					normalized = { url: String( rawValue ), is_external: false, nofollow: false };
				}
				break;
			}
			case 'media': {
				if ( rawValue && 'object' === typeof rawValue ) {
					const obj = rawValue as Record< string, unknown >;
					normalized = { id: obj.id ?? '', url: obj.url ?? '' };
				} else if ( 'number' === typeof rawValue && Number.isFinite( rawValue ) ) {
					normalized = { id: rawValue, url: '' };
				} else {
					normalized = { id: '', url: String( rawValue ) };
				}
				break;
			}
			case 'icons': {
				if ( rawValue && 'object' === typeof rawValue ) {
					const obj = rawValue as Record< string, unknown >;
					normalized = { value: String( obj.value ?? '' ), library: String( obj.library ?? '' ) };
				} else {
					warnings.push( `Skipped invalid icons value for "${ key }".` );
				}
				break;
			}
			case 'repeater': {
				if ( ! Array.isArray( rawValue ) ) {
					warnings.push( `Skipped invalid repeater value for "${ key }".` );
					break;
				}
				const validItems: Record< string, unknown >[] = [];
				rawValue.forEach( ( item, index ) => {
					if ( ! item || 'object' !== typeof item || Array.isArray( item ) ) {
						warnings.push( `Skipped invalid repeater item at index ${ index } for "${ key }".` );
						return;
					}
					validItems.push(
						normalizeRepeaterItem( item as Record< string, unknown >, control.fields, warnings, index )
					);
				} );
				normalized = validItems;
				break;
			}
			default:
				normalized = rawValue;
				warnings.push(
					`Passed through value for unrecognized V3 control type "${ control.type }" on "${ key }".`
				);
		}

		if ( undefined !== normalized ) {
			settings[ key ] = normalized;
		}
	}

	return { settings, warnings };
};
