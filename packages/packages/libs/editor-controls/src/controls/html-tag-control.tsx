import * as React from 'react';
import { useState } from 'react';
import { getElementLabel } from '@elementor/editor-elements';
import { getTagPropTypeUtil, stringPropTypeUtil, type StringPropValue } from '@elementor/editor-props';
import { CollapseIcon, MenuListItem } from '@elementor/editor-ui';
import { Select, type SelectChangeEvent, Stack, styled, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useBoundProp } from '../bound-prop-context';
import { ConditionalControlInfotip } from '../components/conditional-control-infotip';
import ControlActions from '../control-actions/control-actions';
import { createControl } from '../create-control';
import { type ControlProps } from '../utils/types';

export type SelectOption = {
	label: string;
	value: StringPropValue[ 'value' ];
	disabled?: boolean;
};

type Props = ControlProps< {
	options: SelectOption[];
	onChange?: ( newValue: string | null, previousValue: string | null | undefined ) => void;
	fallbackLabels?: Record< string, string >;
} >;

const StyledSelect = styled( Select )( () => ( { '.MuiSelect-select.Mui-disabled': { cursor: 'not-allowed' } } ) );

export const HtmlTagControl = createControl( ( props: Props ) => {
	const {
		options,
		onChange,
		fallbackLabels = {},
		context: { elementId },
	} = props;

	const { propType: boundPropType, value: rawValue } = useBoundProp();
	const propTypeUtil = getTagPropTypeUtil( boundPropType );
	const { value: boundValue, setValue, disabled, placeholder } = useBoundProp( propTypeUtil );
	const value = boundValue ?? stringPropTypeUtil.extract( rawValue ?? null );
	const [ isExpanded, setIsExpanded ] = useState( false );
	const { mainOptions, moreOptions } = splitOptions( options );
	// A chosen text tag would be hidden in the collapsed list.
	const isMoreAlwaysShown = isTextTag( value );
	const hasShowMoreRow = moreOptions.length > 0 && ! isMoreAlwaysShown;
	const isMoreShown = isExpanded || isMoreAlwaysShown;
	const handleChange = ( event: SelectChangeEvent< StringPropValue[ 'value' ] > ) => {
		const newValue = event.target.value || null;

		onChange?.( newValue, value );
		setValue( newValue );
	};

	const elementLabel = getElementLabel( elementId ) ?? 'element';
	const infoTipProps = {
		title: __( 'HTML Tag', 'elementor' ),
		description: ( 'button' === value
			? /* translators: %s is the element name. */
			  __(
					`The tag is locked to 'button' tag because this %s has an action. To pick a different tag, remove the action first.`,
					'elementor'
			  )
			: /* translators: %s is the element name. */
			  __(
					`The tag is locked to 'a' tag because this %s has a link. To pick a different tag, remove the link first.`,
					'elementor'
			  )
		).replace( '%s', elementLabel ),
		isEnabled: !! disabled,
	};

	const renderValue = ( selectedValue: string | null ) => {
		if ( selectedValue ) {
			return findOptionByValue( selectedValue )?.label || fallbackLabels[ selectedValue ] || selectedValue;
		}

		if ( ! placeholder ) {
			return '';
		}

		const placeholderOption = findOptionByValue( placeholder );
		const displayText = placeholderOption?.label || placeholder;

		return (
			<Typography component="span" variant="caption" color="text.tertiary">
				{ displayText }
			</Typography>
		);
	};

	const findOptionByValue = ( searchValue: string | null ) => options.find( ( opt ) => opt.value === searchValue );

	const renderOption = ( { label, ...itemProps }: SelectOption ) => (
		<MenuListItem key={ itemProps.value } { ...itemProps } value={ itemProps.value ?? '' }>
			{ label }
		</MenuListItem>
	);

	return (
		<ControlActions>
			<ConditionalControlInfotip { ...infoTipProps }>
				<StyledSelect
					sx={ { overflow: 'hidden', cursor: disabled ? 'not-allowed' : undefined } }
					displayEmpty
					size="tiny"
					renderValue={ renderValue }
					value={ value ?? '' }
					onChange={ handleChange }
					onClose={ () => setIsExpanded( false ) }
					disabled={ disabled }
					fullWidth
				>
					{ mainOptions.map( renderOption ) }
					{ hasShowMoreRow && (
						<ShowMoreRow
							key={ SHOW_MORE_ROW_KEY }
							isExpanded={ isExpanded }
							onToggle={ () => setIsExpanded( ( wasExpanded ) => ! wasExpanded ) }
						/>
					) }
					{ isMoreShown && moreOptions.map( renderOption ) }
				</StyledSelect>
			</ConditionalControlInfotip>
		</ControlActions>
	);
} );

const SHOW_MORE_ROW_KEY = 'show-more';

const TEXT_TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span' ];

const isTextTag = ( tag: string | null | undefined ) => !! tag && TEXT_TAGS.includes( tag );

/**
 * The text tags (headings, paragraph, inline) go under "Show more" when layout tags come before them,
 * so a container's list starts with its layout tags. A list of text tags only (heading, paragraph) stays whole.
 * @param options
 */
function splitOptions( options: SelectOption[] ): { mainOptions: SelectOption[]; moreOptions: SelectOption[] } {
	const mainOptions = options.filter( ( option ) => ! isTextTag( option.value ) );
	const moreOptions = options.filter( ( option ) => isTextTag( option.value ) );

	if ( ! mainOptions.length || ! moreOptions.length ) {
		return { mainOptions: options, moreOptions: [] };
	}

	return { mainOptions, moreOptions };
}

type ShowMoreRowProps = {
	isExpanded: boolean;
	onToggle: () => void;
};

/*
 * A menu row without a value: the Select neither picks it nor closes on it, so clicking it, or pressing Enter
 * on it, only shows or hides the rest of the list.
 */
function ShowMoreRow( { isExpanded, onToggle, ...props }: ShowMoreRowProps ) {
	const label = isExpanded ? __( 'Show less', 'elementor' ) : __( 'Show more', 'elementor' );

	return (
		<MenuListItem
			{ ...props }
			onClick={ onToggle }
			aria-expanded={ isExpanded }
			primaryTypographyProps={ { variant: 'caption', color: 'text.tertiary' } }
		>
			<Stack component="span" direction="row" alignItems="center" justifyContent="space-between" gap={ 1 }>
				{ label }
				<CollapseIcon open={ isExpanded } fontSize="tiny" />
			</Stack>
		</MenuListItem>
	);
}
