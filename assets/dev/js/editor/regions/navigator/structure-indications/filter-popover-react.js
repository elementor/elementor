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

export const mountReactStructureFilterPopover = ( { button, emptyContainer } ) => {
	const { createElement } = window.React;
	const { createRoot, createPortal } = window.ReactDOM;
	const { FilterIcon } = window.elementorV2.icons;
	const { Checkbox, Divider, Link, Stack, Switch, Typography } = window.elementorV2.ui;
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

	const root = createRoot( mountTarget );
	let emptyMessage = '';
	let lastRenderKey = '';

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
				title
			),
			...Object.entries( optionLabels ).map( ( [ kind, text ] ) => renderRows( kind, text ) )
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
				} )
			)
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
				createElement( Typography, { variant: 'body2', fontSize: 12 }, text )
			)
		);

		const icon = createPortal(
			createElement( FilterIcon, { fontSize: 'tiny', 'aria-hidden': true } ),
			button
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
						__( 'No matching elements', 'elementor' )
					),
					createElement(
						Typography,
						{ variant: 'caption', component: 'p', color: 'text.secondary' },
						emptyMessage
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
								button.focus();
							},
						},
						__( 'Clear filters', 'elementor' )
					)
				),
				emptyContainer
			)
			: null;

		root.render(
			createElement(
				ThemeProvider,
				null,
				icon,
				createElement( Stack, { gap: 0, width: '100%' }, indications, createElement( Divider ), filterOptions ),
				emptyState
			)
		);
	};

	button.setAttribute( 'popovertarget', popover.id );
	button.setAttribute( 'aria-label', __( 'Structure filters and indicators', 'elementor' ) );

	popover.addEventListener( 'toggle', ( event ) => {
		if ( 'open' === event.newState && ! popover.contains( document.activeElement ) ) {
			popover.querySelector( 'input' )?.focus( { preventScroll: true } );
		}
	} );

	popover.addEventListener( 'beforetoggle', ( event ) => {
		button.setAttribute( 'aria-expanded', String( 'open' === event.newState ) );

		if ( 'open' !== event.newState ) {
			return;
		}

		const bounds = button.getBoundingClientRect();
		const viewportWidth = document.documentElement.clientWidth;
		const rtl = 'rtl' === getComputedStyle( button ).direction;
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
		button.focus();
	}, true );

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
			const title = isFiltering
				? __( 'Structure filters active', 'elementor' )
				: __( 'Structure filters and indicators', 'elementor' );

			button.title = title;

			if ( isFiltering ) {
				button.setAttribute( 'aria-description', title );
			} else {
				button.removeAttribute( 'aria-description' );
			}
		},
		getEmptyFilterMessage,
	};
};