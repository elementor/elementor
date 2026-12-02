import {
	getIndicationVisibility,
	getStructureFilters,
	setIndicationVisibility,
	setStructureFilters,
} from './state';
import { scheduleStructureIndicationsSync } from './sync';

export const canUseReactFilterPopover = () => {
	return Boolean(
		window.React &&
		window.ReactDOM?.createRoot &&
		window.elementorV2?.icons?.FilterIcon &&
		window.elementorV2?.ui?.Checkbox &&
		window.elementorV2?.ui?.Divider &&
		window.elementorV2?.ui?.Link &&
		window.elementorV2?.ui?.Stack &&
		window.elementorV2?.ui?.Switch &&
		window.elementorV2?.ui?.ToggleButton &&
		window.elementorV2?.ui?.Tooltip &&
		window.elementorV2?.ui?.Typography &&
		window.elementorV2?.editorUi?.ThemeProvider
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

export const mountReactStructureFilterPopover = ( { host, emptyContainer } ) => {
	const { createElement } = window.React;
	const { createRoot, createPortal } = window.ReactDOM;
	const { FilterIcon } = window.elementorV2.icons;
	const { Checkbox, Divider, Link, Stack, Switch, ToggleButton, Tooltip, Typography } = window.elementorV2.ui;
	const { ThemeProvider } = window.elementorV2.editorUi;

	const optionLabels = {
		interactions: __( 'Interactions', 'elementor' ),
		css: __( 'Custom CSS', 'elementor' ),
	};

	const popover = document.createElement( 'div' );
	popover.id = 'elementor-navigator-structure-filter-popover';
	popover.setAttribute( 'popover', 'auto' );
	popover.className = 'elementor-navigator__structure-filter-popover elementor-navigator__structure-filter-popover--eds';

	const mountTarget = document.createElement( 'div' );
	popover.append( mountTarget );

	const controlRoot = createRoot( host );
	const contentRoot = createRoot( mountTarget );
	let emptyMessage = '';
	let lastRenderKey = '';
	let isPopoverOpen = false;
	let isFilteringActive = false;
	let controlTitle = __( 'Structure filters and indicators', 'elementor' );

	const focusFilterControl = () => {
		host.querySelector( 'button' )?.focus( { preventScroll: true } );
	};

	const rowHoverSx = {
		borderRadius: 1,
		minHeight: 30,
		px: 0.5,
		'&:hover': {
			backgroundColor: 'action.hover',
		},
	};

	const renderSection = ( title, renderRows ) => {
		return createElement(
			Stack,
			{ gap: 0, width: '100%' },
			createElement(
				Typography,
				{
					variant: 'caption',
					color: 'text.primary',
					fontWeight: 'bold',
					sx: { px: 0.5, pb: 0.5 },
				},
				title,
			),
			...Object.entries( optionLabels ).map( ( [ kind, text ] ) => renderRows( kind, text ) ),
		);
	};

	const renderControl = () => {
		controlRoot.render(
			createElement(
				ThemeProvider,
				null,
				createElement(
					Tooltip,
					{ placement: 'top', title: controlTitle },
					createElement(
						ToggleButton,
						{
							'aria-expanded': String( isPopoverOpen ),
							'aria-label': controlTitle,
							onClick: () => {
								if ( isPopoverOpen ) {
									popover.hidePopover();
									return;
								}

								popover.showPopover();
							},
							selected: isPopoverOpen || isFilteringActive,
							size: 'tiny',
							value: 'structure-filter',
						},
						createElement( FilterIcon, { fontSize: 'tiny', 'aria-hidden': true } ),
					),
				),
			),
		);
	};

	const render = () => {
		const indicationVisibility = getIndicationVisibility();
		const filters = getStructureFilters();
		const filtersKey = `${ filters.interactions }/${ filters.css }`;
		const renderKey = `${ filtersKey }|${ indicationVisibility.interactions }|${ indicationVisibility.css }|${ emptyMessage }`;

		if ( renderKey === lastRenderKey ) {
			return;
		}

		lastRenderKey = renderKey;

		const indications = renderSection( __( 'Show indications', 'elementor' ), ( kind, text ) =>
			createElement(
				Stack,
				{
					key: kind,
					direction: 'row',
					alignItems: 'center',
					justifyContent: 'space-between',
					sx: rowHoverSx,
				},
				createElement( Typography, { variant: 'body2', fontSize: 12 }, text ),
				createElement( Switch, {
					size: 'small',
					checked: indicationVisibility[ kind ],
					inputProps: { 'aria-label': text },
					onChange: ( event ) => {
						setIndicationVisibility( kind, event.target.checked );
						lastRenderKey = '';
						render();
						scheduleStructureIndicationsSync();
					},
				} ),
			),
		);

		const filterOptions = renderSection( __( 'Filter structure items', 'elementor' ), ( kind, text ) =>
			createElement(
				Stack,
				{
					key: kind,
					direction: 'row',
					alignItems: 'center',
					gap: 1,
					sx: rowHoverSx,
				},
				createElement( Checkbox, {
					size: 'small',
					checked: filters[ kind ],
					inputProps: { 'aria-label': text },
					onChange: ( event ) => {
						setStructureFilters( {
							...getStructureFilters(),
							[ kind ]: event.target.checked,
						} );
						lastRenderKey = '';
						render();
						scheduleStructureIndicationsSync();
					},
				} ),
				createElement( Typography, { variant: 'body2', fontSize: 12 }, text ),
			),
		);

		const emptyState = emptyMessage
			? createPortal(
				createElement(
					Stack,
					{
						alignItems: 'center',
						gap: 1,
						className: 'elementor-navigator__structure-filter-empty',
						sx: { px: 2, pt: 3, pb: 2, color: 'text.secondary', textAlign: 'center' },
					},
					createElement( FilterIcon, { fontSize: 'small', 'aria-hidden': true } ),
					createElement(
						Typography,
						{ variant: 'subtitle2', component: 'div', color: 'text.primary' },
						__( 'No matching elements', 'elementor' ),
					),
					createElement(
						Typography,
						{ variant: 'caption', component: 'p', color: 'text.secondary' },
						emptyMessage,
					),
					createElement(
						Link,
						{
							component: 'button',
							type: 'button',
							variant: 'caption',
							color: 'secondary',
							onClick: () => {
								setStructureFilters( { interactions: false, css: false } );
								scheduleStructureIndicationsSync();
								lastRenderKey = '';
								render();
								focusFilterControl();
							},
						},
						__( 'Clear filters', 'elementor' ),
					),
				),
				emptyContainer,
			)
			: null;

		contentRoot.render(
			createElement(
				ThemeProvider,
				null,
				createElement(
					Stack,
					{ gap: 0, width: '100%' },
					indications,
					createElement( Divider ),
					filterOptions,
				),
				emptyState,
			),
		);
	};

	popover.addEventListener( 'toggle', ( event ) => {
		isPopoverOpen = 'open' === event.newState;
		renderControl();

		if ( 'open' === event.newState ) {
			const activeElement = popover.ownerDocument.activeElement;

			if ( ! popover.contains( activeElement ) ) {
				popover.querySelector( 'input' )?.focus( { preventScroll: true } );
			}
		}
	} );

	popover.addEventListener( 'beforetoggle', ( event ) => {
		if ( 'open' !== event.newState ) {
			return;
		}

		const triggerButton = host.querySelector( 'button' );
		const bounds = ( triggerButton ?? host ).getBoundingClientRect();
		const viewportWidth = document.documentElement.clientWidth;
		const rtl = 'rtl' === getComputedStyle( host ).direction;
		const left = rtl ? `${ bounds.left }px` : `${ bounds.right }px - var(--e-editor-navigator-structure-filter-width)`;

		popover.style.left = `clamp(8px, ${ left }, ${ viewportWidth }px - var(--e-editor-navigator-structure-filter-width) - 8px)`;
		popover.style.top = `clamp(8px, ${ bounds.bottom + 6 }px, 100dvh - 225px)`;
		lastRenderKey = '';
		render();
	} );

	popover.addEventListener( 'keydown', ( event ) => {
		if ( 'Escape' !== event.key ) {
			return;
		}

		event.preventDefault();
		event.stopPropagation();
		popover.hidePopover();
		focusFilterControl();
	}, true );

	renderControl();
	render();

	return {
		popover,
		setEmptyMessage: ( message ) => {
			emptyMessage = message;
			emptyContainer.toggleAttribute( 'hidden', ! message );
			lastRenderKey = '';
			render();
		},
		rerender: () => {
			lastRenderKey = '';
			render();
		},
		updateControlChrome: ( isFiltering ) => {
			isFilteringActive = isFiltering;
			controlTitle = isFiltering
				? __( 'Structure filters active', 'elementor' )
				: __( 'Structure filters and indicators', 'elementor' );
			renderControl();
		},
		getEmptyFilterMessage,
	};
};