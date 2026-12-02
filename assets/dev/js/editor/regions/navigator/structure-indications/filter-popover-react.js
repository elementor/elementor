import {
	getIndicationVisibility,
	getStructureFilters,
	setIndicationVisibility,
	setStructureFilters,
} from './state';
import { scheduleStructureIndicationsSync } from './sync';

const STRUCTURE_FILTER_POPOVER_WIDTH_PX = 224;

export const canUseReactFilterPopover = () => {
	return Boolean(
		window.React &&
		window.ReactDOM?.createRoot &&
		window.elementorV2?.icons?.FilterIcon &&
		window.elementorV2?.editorUi?.PopoverBody &&
		window.elementorV2?.editorUi?.PopoverHeader &&
		window.elementorV2?.editorUi?.ThemeProvider &&
		window.elementorV2?.ui?.Box &&
		window.elementorV2?.ui?.Checkbox &&
		window.elementorV2?.ui?.FormControlLabel &&
		window.elementorV2?.ui?.Divider &&
		window.elementorV2?.ui?.Link &&
		window.elementorV2?.ui?.Popover &&
		window.elementorV2?.ui?.Stack &&
		window.elementorV2?.ui?.Switch &&
		window.elementorV2?.ui?.ToggleButton &&
		window.elementorV2?.ui?.Tooltip &&
		window.elementorV2?.ui?.Typography,
	);
};

const getEmptyFilterMessage = ( filters ) => {
	if ( filters.interactions && filters.css ) {
		return __( 'No elements on this page have Interactions or Custom CSS.', 'elementor' );
	}

	if ( filters.interactions ) {
		return __( 'No elements on this page have Interactions.', 'elementor' );
	}

	return __( 'No elements on this page have Custom CSS.', 'elementor' );
};

const StructureFilterPopover = () => {
	const { createElement, Fragment, useEffect, useState } = window.React;
	const { FilterIcon } = window.elementorV2.icons;
	const { PopoverBody, PopoverHeader, ThemeProvider } = window.elementorV2.editorUi;
	const {
		Box,
		Checkbox,
		FormControlLabel,
		Divider,
		Link,
		Popover,
		Stack,
		Switch,
		ToggleButton,
		Tooltip,
		Typography,
	} = window.elementorV2.ui;

	const [ anchorEl, setAnchorEl ] = useState( null );
	const [ filters, setFilters ] = useState( () => getStructureFilters() );
	const [ indicationVisibility, setIndicationVisibilityState ] = useState( () => getIndicationVisibility() );
	const isPopoverOpen = Boolean( anchorEl );
	const isFiltering = filters.interactions || filters.css;
	const tooltipTitle = isFiltering
		? __( 'Structure filters active', 'elementor' )
		: __( 'Structure filters and indicators', 'elementor' );

	const optionLabels = {
		interactions: __( 'Interactions', 'elementor' ),
		css: __( 'Custom CSS', 'elementor' ),
	};

	const refreshFromSharedState = () => {
		setIndicationVisibilityState( getIndicationVisibility() );
	};

	useEffect( () => {
		const onSynced = () => {
			refreshFromSharedState();
		};

		window.addEventListener( 'elementor/navigator/structure-indications/synced', onSynced );

		return () => {
			window.removeEventListener( 'elementor/navigator/structure-indications/synced', onSynced );
		};
	}, [] );

	const rowHoverSx = {
		borderRadius: 1,
		minHeight: 30,
		marginInline: 0,
		width: '100%',
		'&:hover': {
			backgroundColor: 'action.hover',
		},
	};

	const renderSection = ( title, renderRows ) => {
		return createElement(
			Stack,
			{ gap: 0.25, width: '100%' },
			createElement(
				Typography,
				{
					variant: 'caption',
					color: 'text.primary',
					fontWeight: 'bold',
					sx: { pb: 0.25 },
				},
				title,
			),
			...Object.entries( optionLabels ).map( ( [ kind, text ] ) => renderRows( kind, text ) ),
		);
	};

	const updateFilters = ( kind, checked ) => {
		const nextFilters = {
			...filters,
			[ kind ]: checked,
		};

		setStructureFilters( nextFilters );
		setFilters( nextFilters );
		scheduleStructureIndicationsSync();
	};

	const updateIndicationVisibility = ( kind, checked ) => {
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
		setAnchorEl( null );
	};

	const headerClearAction = isFiltering
		? [
			createElement(
				Link,
				{
					key: 'clear-structure-filters',
					component: 'button',
					type: 'button',
					variant: 'caption',
					color: 'secondary',
					onClick: clearStructureFilters,
					sx: { fontSize: '11px' },
				},
				__( 'Clear all', 'elementor' ),
			),
		]
		: [];

	return createElement(
		ThemeProvider,
		null,
		createElement(
			Fragment,
			null,
			createElement(
				Tooltip,
				{ placement: 'top', title: __( 'Filters', 'elementor' ) },
				createElement(
					ToggleButton,
					{
						'aria-expanded': String( isPopoverOpen ),
						'aria-label': tooltipTitle,
						onClick: ( event ) => {
							setAnchorEl( isPopoverOpen ? null : event.currentTarget );
						},
						selected: isPopoverOpen || isFiltering,
						size: 'tiny',
						value: 'structure-filter',
					},
					createElement( FilterIcon, { fontSize: 'tiny', 'aria-hidden': true } ),
				),
			),
			createElement(
				Popover,
				{
					anchorEl,
					anchorOrigin: {
						horizontal: 'right',
						vertical: 'bottom',
					},
					disableAutoFocus: true,
					onClose: () => setAnchorEl( null ),
					open: isPopoverOpen,
					slotProps: {
						paper: {
							className: 'elementor-navigator__structure-filter-popover-mui',
							onMouseDown: ( event ) => {
								event.stopPropagation();
							},
						},
					},
					sx: {
						maxWidth: `${ STRUCTURE_FILTER_POPOVER_WIDTH_PX }px`,
					},
					transformOrigin: {
						horizontal: 'right',
						vertical: 'top',
					},
				},
				createElement( PopoverHeader, {
					actions: headerClearAction,
					icon: createElement( FilterIcon, { fontSize: 'tiny', 'aria-hidden': true } ),
					onClose: () => setAnchorEl( null ),
					sx: { pr: 2 },
					title: __( 'Filters', 'elementor' ),
				} ),
				createElement( Divider, { sx: { borderWidth: '1px 0 0 0' } } ),
				createElement(
					PopoverBody,
					{
						fillWidth: true,
						height: 'auto',
						width: STRUCTURE_FILTER_POPOVER_WIDTH_PX,
					},
					createElement(
						Box,
						{
							className: 'elementor-navigator__structure-filter-popover-content',
							onMouseDown: ( event ) => {
								event.stopPropagation();
							},
							sx: {
								boxSizing: 'border-box',
								display: 'flex',
								flexDirection: 'column',
								gap: 1,
								px: 2,
								py: 1.5,
								width: '100%',
							},
						},
						renderSection( __( 'Show indications', 'elementor' ), ( kind, text ) =>
							createElement( FormControlLabel, {
								key: `indication-${ kind }`,
								control: createElement( Switch, {
									checked: indicationVisibility[ kind ],
									inputProps: { 'aria-label': text },
									onChange: ( event ) => {
										updateIndicationVisibility( kind, event.target.checked );
									},
									size: 'small',
								} ),
								label: createElement(
									Typography,
									{ component: 'span', fontSize: 12, variant: 'body2' },
									text,
								),
								labelPlacement: 'start',
								sx: {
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
										marginInlineEnd: 0.5,
									},
								},
							} ),
						),
						createElement( Divider, { sx: { my: 0.25 } } ),
						renderSection( __( 'Filter structure items', 'elementor' ), ( kind, text ) =>
							createElement(
								Stack,
								{
									key: `filter-${ kind }`,
									alignItems: 'center',
									direction: 'row',
									gap: 1,
									sx: rowHoverSx,
									width: '100%',
								},
								createElement( Checkbox, {
									checked: filters[ kind ],
									id: `elementor-structure-filter-${ kind }`,
									inputProps: { 'aria-label': text },
									onChange: ( event ) => {
										updateFilters( kind, event.target.checked );
									},
									size: 'small',
									sx: { flex: 'none', padding: 0 },
								} ),
								createElement(
									Typography,
									{
										component: 'label',
										htmlFor: `elementor-structure-filter-${ kind }`,
										sx: { cursor: 'pointer', flex: 1, textAlign: 'start' },
										variant: 'body2',
										fontSize: 12,
									},
									text,
								),
							),
						),
					),
				),
			),
		),
	);
};

export const mountReactStructureFilterPopover = ( { host } ) => {
	const { createElement } = window.React;
	const { createRoot } = window.ReactDOM;

	const root = createRoot( host );

	root.render( createElement( StructureFilterPopover ) );

	return {
		getEmptyFilterMessage,
		popover: null,
		rerender: () => {},
		setEmptyMessage: () => {},
		updateControlChrome: () => {},
	};
};
