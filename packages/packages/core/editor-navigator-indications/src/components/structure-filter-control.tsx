import * as React from 'react';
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
	usePopupState,
	useTheme,
} from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { isCustomCssAvailable } from '../config';
import { type IndicationKind, setIndicationShown } from '../legacy/preferences';
import { useFilterResult } from '../store/filter-result';
import { useIndicationVisibility } from '../store/indication-visibility';
import {
	isFiltering as getIsFiltering,
	NO_FILTERS,
	setStructureFilters,
	useStructureFilters,
} from '../store/structure-filters';
const STRUCTURE_FILTER_POPOVER_WIDTH_PX = 256;

const OPTION_LABELS: Record< IndicationKind, () => string > = {
	interactions: () => __( 'Interactions', 'elementor' ),
	css: () => __( 'Custom CSS', 'elementor' ),
};

const getVisibleKinds = (): IndicationKind[] =>
	isCustomCssAvailable() ? [ 'interactions', 'css' ] : [ 'interactions' ];

const rowSx = {
	minHeight: 30,
	marginInline: 0,
	width: '100%',
};

const stopPropagation = ( event: React.MouseEvent ) => {
	event.stopPropagation();
};

// Opens beside the Structure panel, level with its header: to its left, or to its right on RTL sites.
const getPopoverAnchor = ( button: HTMLElement | null ) =>
	button?.closest( '#elementor-navigator' )?.querySelector< HTMLElement >( '#elementor-navigator__header' ) ?? button;

export function StructureFilterControl() {
	const popupState = usePopupState( { variant: 'popover', popupId: 'elementor-structure-filter' } );
	const filters = useStructureFilters();
	const indicationVisibility = useIndicationVisibility();
	// Nothing to filter on an empty page.
	const { isPageEmpty } = useFilterResult();
	const theme = useTheme();
	const isRtl = 'rtl' === theme.direction;
	const isPopoverOpen = popupState.isOpen;
	const isFiltering = getIsFiltering( filters );
	const label = isFiltering
		? __( 'Structure filters active', 'elementor' )
		: __( 'Structure filters and indicators', 'elementor' );

	const visibleKinds = getVisibleKinds();

	const renderSection = ( title: string, renderRow: ( kind: IndicationKind, text: string ) => React.ReactNode ) => (
		<Stack gap={ 0.25 } width="100%">
			<Typography color="text.primary" fontWeight="bold" sx={ { pb: 0.25 } } variant="caption">
				{ title }
			</Typography>
			{ visibleKinds.map( ( kind ) => renderRow( kind, OPTION_LABELS[ kind ]() ) ) }
		</Stack>
	);

	const closePopover = () => popupState.close();

	const clearFilters = () => {
		setStructureFilters( NO_FILTERS );
		closePopover();
	};

	const togglePopover = ( event: React.MouseEvent< HTMLElement > ) => {
		if ( isPopoverOpen ) {
			closePopover();

			return;
		}

		popupState.open( event.currentTarget );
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
				anchorEl={ getPopoverAnchor( popupState.anchorEl as HTMLElement | null ) }
				anchorOrigin={ { vertical: 'bottom', horizontal: isRtl ? 'right' : 'left' } }
				disableAutoFocus
				marginThreshold={ 8 }
				onClose={ closePopover }
				open={ isPopoverOpen }
				slotProps={ {
					paper: {
						onMouseDown: stopPropagation,
						sx: {
							// 8px between the popover and the Structure panel.
							marginInlineStart: isRtl ? 1 : -1,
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
				transformOrigin={ { vertical: 'top', horizontal: isRtl ? 'left' : 'right' } }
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
											setIndicationShown( kind, event.target.checked );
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
									...rowSx,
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
								sx={ rowSx }
								width="100%"
							>
								<Checkbox
									checked={ filters[ kind ] }
									disabled={ isPageEmpty }
									id={ `elementor-structure-filter-${ kind }` }
									inputProps={ { 'aria-label': text } }
									onChange={ ( event: React.ChangeEvent< HTMLInputElement > ) => {
										setStructureFilters( { ...filters, [ kind ]: event.target.checked } );
									} }
									size="small"
									sx={ {
										flex: 'none',
										padding: 0,
										// WordPress admin CSS shows disabled native checkboxes (opacity .7), which draws a second box.
										'& input[type="checkbox"]:disabled': { opacity: 0 },
									} }
								/>
								<Typography
									component="label"
									fontSize={ 12 }
									color={ isPageEmpty ? 'text.disabled' : undefined }
									htmlFor={ `elementor-structure-filter-${ kind }` }
									sx={ { cursor: isPageEmpty ? 'default' : 'pointer', flex: 1, textAlign: 'start' } }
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
