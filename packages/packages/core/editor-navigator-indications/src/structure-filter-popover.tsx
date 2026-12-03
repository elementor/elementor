import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PopoverBody, PopoverHeader, ThemeProvider } from '@elementor/editor-ui';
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

import { getEmptyFilterMessage, STRUCTURE_FILTER_POPOVER_WIDTH_PX } from './structure-filter-messages';
import {
	getStructureFilterPopoverAnchorPosition,
	subscribeStructureFilterPopoverAnchorPosition,
} from './structure-filter-popover-position';
import { type StructureFilterKind, type StructureIndicationsFilterApi } from './types';

type Props = {
	api: StructureIndicationsFilterApi;
};

const OPTION_LABELS: Record< StructureFilterKind, () => string > = {
	interactions: () => __( 'Interactions', 'elementor' ),
	css: () => __( 'Custom CSS', 'elementor' ),
};

const getVisibleFilterKinds = ( api: StructureIndicationsFilterApi ): StructureFilterKind[] => {
	const kinds: StructureFilterKind[] = [ 'interactions' ];

	if ( api.isCustomCssFilterAvailable() ) {
		kinds.push( 'css' );
	}

	return kinds;
};

const rowHoverSx = {
	borderRadius: 1,
	minHeight: 30,
	marginInline: 0,
	width: '100%',
	'&:hover': {
		backgroundColor: 'action.hover',
	},
};

type AnchorPosition = {
	left: number;
	top: number;
};

export function StructureFilterPopover( { api }: Props ) {
	const {
		getIndicationVisibility,
		getStructureFilters,
		scheduleStructureIndicationsSync,
		setIndicationVisibility,
		setStructureFilters,
	} = api;

	const filterButtonRef = useRef< HTMLElement | null >( null );
	const [ anchorPosition, setAnchorPosition ] = useState< AnchorPosition | null >( null );
	const [ filters, setFilters ] = useState( () => getStructureFilters() );
	const [ indicationVisibility, setIndicationVisibilityState ] = useState( () => getIndicationVisibility() );
	const theme = useTheme();
	const isRtl = 'rtl' === theme.direction;
	const isPopoverOpen = Boolean( anchorPosition );
	const isFiltering = filters.interactions || filters.css;
	const tooltipTitle = isFiltering
		? __( 'Structure filters active', 'elementor' )
		: __( 'Structure filters and indicators', 'elementor' );

	useEffect( () => {
		const onSynced = () => {
			setIndicationVisibilityState( getIndicationVisibility() );
		};

		window.addEventListener( 'elementor/navigator/structure-indications/synced', onSynced );

		return () => {
			window.removeEventListener( 'elementor/navigator/structure-indications/synced', onSynced );
		};
	}, [ getIndicationVisibility ] );

	useEffect( () => {
		if ( ! isPopoverOpen || ! filterButtonRef.current ) {
			return;
		}

		return subscribeStructureFilterPopoverAnchorPosition( filterButtonRef.current, isRtl, setAnchorPosition );
	}, [ isPopoverOpen, isRtl ] );

	const visibleFilterKinds = getVisibleFilterKinds( api );

	const renderSection = (
		title: string,
		renderRows: ( kind: StructureFilterKind, text: string ) => React.ReactNode
	) => (
		<Stack gap={ 0.25 } width="100%">
			<Typography color="text.primary" fontWeight="bold" sx={ { pb: 0.25 } } variant="caption">
				{ title }
			</Typography>
			{ visibleFilterKinds.map( ( kind ) => renderRows( kind, OPTION_LABELS[ kind ]() ) ) }
		</Stack>
	);

	const updateFilters = ( kind: StructureFilterKind, checked: boolean ) => {
		const nextFilters = {
			...filters,
			[ kind ]: checked,
		};

		setStructureFilters( nextFilters );
		setFilters( nextFilters );
		scheduleStructureIndicationsSync();
	};

	const updateIndicationVisibility = ( kind: StructureFilterKind, checked: boolean ) => {
		setIndicationVisibility( kind, checked );
		setIndicationVisibilityState( {
			...indicationVisibility,
			[ kind ]: checked,
		} );
		scheduleStructureIndicationsSync();
	};

	const clearStructureFilters = () => {
		const cleared = { interactions: false, css: false };

		setStructureFilters( cleared );
		setFilters( cleared );
		scheduleStructureIndicationsSync();
		closePopover();
	};

	const closePopover = () => {
		filterButtonRef.current = null;
		setAnchorPosition( null );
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
		<ThemeProvider>
			<Tooltip placement="top" title={ __( 'Filters', 'elementor' ) }>
				<ToggleButton
					aria-expanded={ String( isPopoverOpen ) }
					aria-label={ tooltipTitle }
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
						className: 'elementor-navigator__structure-filter-popover-mui',
						onMouseDown: ( event: React.MouseEvent ) => {
							event.stopPropagation();
						},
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
										onClick={ clearStructureFilters }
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
				<PopoverBody fillWidth height="auto" overflow="visible" width={ STRUCTURE_FILTER_POPOVER_WIDTH_PX }>
					<Box
						className="elementor-navigator__structure-filter-popover-content"
						onMouseDown={ ( event: React.MouseEvent ) => {
							event.stopPropagation();
						} }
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
											updateIndicationVisibility( kind, event.target.checked );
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
										updateFilters( kind, event.target.checked );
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
				</PopoverBody>
			</Popover>
		</ThemeProvider>
	);
}

export function mountStructureFilterPopover( host: HTMLElement, api: StructureIndicationsFilterApi ) {
	const root = createRoot( host );

	root.render( <StructureFilterPopover api={ api } /> );

	return {
		getEmptyFilterMessage,
		popover: null,
		rerender: () => {},
		setEmptyMessage: () => {},
		updateControlChrome: () => {},
	};
}
