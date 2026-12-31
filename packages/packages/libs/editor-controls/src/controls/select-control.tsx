import * as React from 'react';
import {
	getTagPropTypeUtil,
	type PropTypeUtil,
	stringPropTypeUtil,
	type StringPropValue,
} from '@elementor/editor-props';
import { MenuListItem } from '@elementor/editor-ui';
import {
	MenuSubheader,
	Select,
	type SelectChangeEvent,
	type SelectProps,
	type SxProps,
	type Theme,
	Typography,
} from '@elementor/ui';

import { useBoundProp } from '../bound-prop-context';
import ControlActions from '../control-actions/control-actions';
import { createControl } from '../create-control';

export type SelectOption = {
	label: string;
	value: StringPropValue[ 'value' ];
	disabled?: boolean;
};

export type SelectOptionGroup = {
	label: string;
	options: SelectOption[];
};

type SelectControlProps = {
	options?: SelectOption[];
	groups?: SelectOptionGroup[];
	onChange?: ( newValue: string | null, previousValue: string | null | undefined ) => void;
	MenuProps?: SelectProps[ 'MenuProps' ];
	ariaLabel?: string;
	fallbackValues?: Record< string, string >;
	propTypeUtil?: PropTypeUtil< string, string | null >;
};

const MENU_LIST_MAX_HEIGHT = '160px';

const DEFAULT_MENU_PROPS = {
	MenuListProps: {
		sx: {
			maxHeight: MENU_LIST_MAX_HEIGHT,
		},
	},
};

export const SelectControl = createControl(
	( {
		options = [],
		groups = [],
		onChange,
		MenuProps = DEFAULT_MENU_PROPS,
		ariaLabel,
		fallbackValues,
		propTypeUtil,
	}: SelectControlProps ) => {
		const { propType: boundPropType, value: rawValue } = useBoundProp();
		const resolvedPropTypeUtil = propTypeUtil ?? getTagPropTypeUtil( boundPropType );
		const { value: boundValue, setValue, disabled, placeholder } = useBoundProp( resolvedPropTypeUtil );
		const value = boundValue ?? stringPropTypeUtil.extract( rawValue ?? null );
		const handleChange = ( event: SelectChangeEvent< StringPropValue[ 'value' ] > ) => {
			const newValue = event.target.value || null;

			onChange?.( newValue, value );
			setValue( newValue );
		};
		const flatOptions = flattenGroupedOptions( options, groups );
		const isStoredValueAvailable = flatOptions.some( ( option ) => option.value === value );
		const resolvedValue = ( ! isStoredValueAvailable && value && fallbackValues?.[ value ] ) || value;
		const isDisabled = disabled || flatOptions.length === 0;
		const menuProps = groups.length ? getStickyGroupMenuProps( MenuProps ) : MenuProps;

		return (
			<ControlActions>
				<Select
					sx={ { overflow: 'hidden' } }
					displayEmpty
					size="tiny"
					MenuProps={ menuProps }
					aria-label={ ariaLabel || placeholder }
					renderValue={ ( selectedValue: string | null ) =>
						getSelectRenderValue( flatOptions, placeholder, selectedValue )
					}
					value={ resolvedValue ?? '' }
					onChange={ handleChange }
					disabled={ isDisabled }
					fullWidth
				>
					{ groups.length
						? groups.flatMap( ( group ) => renderGroup( group ) )
						: options.map( ( option ) => renderOption( option ) ) }
				</Select>
			</ControlActions>
		);
	}
);

const GROUPED_OPTION_INDENT = 3.5;

function getStickyGroupMenuProps( menuProps: SelectProps[ 'MenuProps' ] ): SelectProps[ 'MenuProps' ] {
	const listProps = menuProps?.MenuListProps;

	return {
		...menuProps,
		MenuListProps: {
			...listProps,
			// Sticky labels only stick while their own list is the element that scrolls.
			sx: [ ...toSxArray( listProps?.sx ), { overflowY: 'auto', paddingTop: 0 } ],
		},
	};
}

function toSxArray( sx: SxProps< Theme > | undefined ) {
	if ( ! sx ) {
		return [];
	}

	return Array.isArray( sx ) ? sx : [ sx ];
}

const GROUP_LABEL_SX = { fontWeight: 400, color: 'text.tertiary' } as const;

function renderGroup( group: SelectOptionGroup ): React.ReactNode[] {
	return [
		<MenuSubheader key={ `group-${ group.label }` } sx={ GROUP_LABEL_SX }>
			{ group.label }
		</MenuSubheader>,
		...group.options.map( ( option ) => renderOption( option, true ) ),
	];
}

function renderOption( { label, ...props }: SelectOption, isGrouped = false ): React.ReactNode {
	return (
		<MenuListItem
			key={ props.value }
			{ ...props }
			value={ props.value ?? '' }
			sx={ isGrouped ? { pl: GROUPED_OPTION_INDENT } : undefined }
		>
			{ label }
		</MenuListItem>
	);
}

function flattenGroupedOptions( options: SelectOption[], groups: SelectOptionGroup[] ): SelectOption[] {
	if ( ! groups.length ) {
		return options;
	}

	return groups.flatMap( ( group ) => group.options );
}

export function getSelectRenderValue(
	options: SelectOption[],
	placeholder: string | null | undefined,
	selectedValue: string | null
): React.ReactNode {
	const optionWithValue = ( v: string | null ) => options.find( ( { value } ) => value === v );

	if ( ! isUnsetSelectValue( selectedValue ) ) {
		return optionWithValue( selectedValue )?.label ?? selectedValue;
	}

	if ( placeholder ) {
		const text = optionWithValue( placeholder )?.label ?? placeholder;
		return (
			<Typography component="span" variant="inherit" color="text.tertiary">
				{ text }
			</Typography>
		);
	}

	return options.find( ( { value } ) => isUnsetSelectValue( value ) )?.label ?? '';
}

function isUnsetSelectValue( value: string | null | undefined ): boolean {
	return value === null || value === undefined || value === '';
}
