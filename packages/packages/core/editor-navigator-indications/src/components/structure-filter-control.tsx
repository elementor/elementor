import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { PopoverHeader } from '@elementor/editor-ui';
import { FilterIcon } from '@elementor/icons';
import {
	Box,
	Checkbox,
	Divider,
	FormControlLabel,
	Link,
	Popover,
	Stack,
	Switch,
	ToggleButton,
	Tooltip,
	Typography,
	useTheme,
} from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { isCustomCssAvailable } from '../config';
import { setIndicationVisibility, useIndicationVisibility } from '../store/indication-visibility';
import {
	type IndicationKind,
	isFiltering as getIsFiltering,
	NO_FILTERS,
	setStructureFilters,
	useStructureFilters,
} from '../store/structure-filters';
import {
	getStructureFilterPopoverAnchorPosition,
	STRUCTURE_FILTER_POPOVER_WIDTH_PX,
	subscribeStructureFilterPopoverAnchorPosition,
} from './popover-position';

type AnchorPosition = {
	left: number;
	top: number;
};

const OPTION_LABELS: Record< IndicationKind, () => string > = {
	interactions: () => __( 'Interactions', 'elementor' ),
	css: () => __( 'Custom CSS', 'elementor' ),
};

const getVisibleKinds = (): IndicationKind[] =>
	isCustomCssAvailable() ? [ 'interactions', 'css' ] : [ 'interactions' ];

const rowHoverSx = {
	borderRadius: 1,
	minHeight: 30,
	marginInline: 0,
	width: '100%',
	'&:hover': {
		backgroundColor: 'action.hover',
	},
};

const stopPropagation = ( event: React.MouseEvent ) => {
	event.stopPropagation();
};

export function StructureFilterControl() {
	const filterButtonRef = useRef< HTMLElement | null >( null );
	const [ anchorPosition, setAnchorPosition ] = useState< AnchorPosition | null >( null );
	const filters = useStructureFilters();
	const indicationVisibility = useIndicationVisibility();
	const theme = useTheme();
	const isRtl = 'rtl' === theme.direction;
	const isPopoverOpen = Boolean( anchorPosition );
	const isFiltering = getIsFiltering( filters );
	const label = isFiltering
		? __( 'Structure filters active', 'elementor' )
		: __( 'Structure filters and indicators', 'elementor' );

	useEffect( () => {
		if ( ! isPopoverOpen || ! filterButtonRef.current ) {
			return;
		}

		return subscribeStructureFilterPopoverAnchorPosition( filterButtonRef.current, isRtl, setAnchorPosition );
	}, [ isPopoverOpen, isRtl ] );

	const visibleKinds = getVisibleKinds();

	const renderSection = ( title: string, renderRow: ( kind: IndicationKind, text: string ) => React.ReactNode ) => (
		<Stack gap={ 0.25 } width="100%">
			<Typography color="text.primary" fontWeight="bold" sx={ { pb: 0.25 } } variant="caption">
				{ title }
			</Typography>
			{ visibleKinds.map( ( kind ) => renderRow( kind, OPTION_LABELS[ kind ]() ) ) }
		</Stack>
	);

	const closePopover = () => {
		filterButtonRef.current = null;
		setAnchorPosition( null );
	};

	const clearFilters = () => {
		setStructureFilters( NO_FILTERS );
		closePopover();
	};

	const togglePopover = ( event: React.MouseEvent< HTMLElement > ) => {
		if ( isPopoverOpen ) {
			closePopover();
			return;
		}

		filterButtonRef.current = event.currentTarget;
		setAnchorPosition( getStructureFilterPopoverAnchorPosition( event.currentTarget, isRtl ) );
	};

	return (
		<>
			<Tooltip placement="top" title={ __( 'Filters', 'elementor' ) }>
				<ToggleButton
					aria-expanded={ isPopoverOpen }
					aria-label={ label }
					onClick={ togglePopover }
					selected={ isPopoverOpen || isFiltering }
					size="tiny"
					value="structure-filter"
				>
					<FilterIcon aria-hidden fontSize="tiny" />
				</ToggleButton>
			</Tooltip>
			<Popover
				anchorPosition={ anchorPosition ?? undefined }
				anchorReference="anchorPosition"
				disableAutoFocus
				marginThreshold={ 8 }
				onClose={ closePopover }
				open={ isPopoverOpen }
				slotProps={ {
					paper: {
						onMouseDown: stopPropagation,
						sx: {
							border: 'none',
							boxSizing: 'border-box',
							maxWidth: `${ STRUCTURE_FILTER_POPOVER_WIDTH_PX }px`,
							width: `${ STRUCTURE_FILTER_POPOVER_WIDTH_PX }px`,
						},
					},
				} }
				sx={ {
					maxWidth: `${ STRUCTURE_FILTER_POPOVER_WIDTH_PX }px`,
				} }
				transformOrigin={ {
					horizontal: 'left',
					vertical: 'top',
				} }
			>
				<PopoverHeader
					actions={
						isFiltering
							? [
									<Link
										color="secondary"
										component="button"
										key="clear-structure-filters"
										onClick={ clearFilters }
										sx={ { fontSize: '11px' } }
										type="button"
										variant="caption"
									>
										{ __( 'Clear all', 'elementor' ) }
									</Link>,
							  ]
							: []
					}
					icon={ <FilterIcon aria-hidden fontSize="tiny" /> }
					onClose={ closePopover }
					sx={ { pl: 2, pr: 1 } }
					title={ __( 'Filters', 'elementor' ) }
				/>
				<Divider sx={ { borderWidth: '1px 0 0 0' } } />
				<Box
					display="flex"
					flexDirection="column"
					sx={ {
						height: 'auto',
						overflow: 'visible',
						width: `${ STRUCTURE_FILTER_POPOVER_WIDTH_PX }px`,
						maxWidth: STRUCTURE_FILTER_POPOVER_WIDTH_PX,
					} }
				>
					<Box
						onMouseDown={ stopPropagation }
						sx={ {
							boxSizing: 'border-box',
							display: 'flex',
							flexDirection: 'column',
							gap: 1,
							paddingBlock: 1.5,
							paddingInline: 2,
							width: '100%',
						} }
					>
						{ renderSection( __( 'Show indications', 'elementor' ), ( kind, text ) => (
							<FormControlLabel
								control={
									<Switch
										checked={ indicationVisibility[ kind ] }
										inputProps={ { 'aria-label': text } }
										onChange={ ( event: React.ChangeEvent< HTMLInputElement > ) => {
											setIndicationVisibility( kind, event.target.checked );
										} }
										size="small"
									/>
								}
								key={ `indication-${ kind }` }
								label={
									<Typography component="span" fontSize={ 12 } variant="body2">
										{ text }
									</Typography>
								}
								labelPlacement="start"
								sx={ {
									...rowHoverSx,
									gap: 1,
									justifyContent: 'space-between',
									margin: 0,
									'& .MuiFormControlLabel-label': {
										flex: 1,
										textAlign: 'start',
									},
									'& .MuiSwitch-root': {
										flex: 'none',
										marginInlineEnd: 0,
									},
								} }
							/>
						) ) }
						<Divider sx={ { my: 0.25 } } />
						{ renderSection( __( 'Filter structure items', 'elementor' ), ( kind, text ) => (
							<Stack
								alignItems="center"
								direction="row"
								gap={ 1 }
								key={ `filter-${ kind }` }
								sx={ rowHoverSx }
								width="100%"
							>
								<Checkbox
									checked={ filters[ kind ] }
									id={ `elementor-structure-filter-${ kind }` }
									inputProps={ { 'aria-label': text } }
									onChange={ ( event: React.ChangeEvent< HTMLInputElement > ) => {
										setStructureFilters( { ...filters, [ kind ]: event.target.checked } );
									} }
									size="small"
									sx={ { flex: 'none', padding: 0 } }
								/>
								<Typography
									component="label"
									fontSize={ 12 }
									htmlFor={ `elementor-structure-filter-${ kind }` }
									sx={ { cursor: 'pointer', flex: 1, textAlign: 'start' } }
									variant="body2"
								>
									{ text }
								</Typography>
							</Stack>
						) ) }
					</Box>
				</Box>
			</Popover>
		</>
	);
}
