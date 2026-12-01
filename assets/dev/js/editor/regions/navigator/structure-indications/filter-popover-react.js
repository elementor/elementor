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
		window.elementorV2?.ui?.Switch &&
		window.elementorV2?.editorUi?.ThemeProvider
	);
};

const getEmptyFilterMessage = ( filters ) => {
	if ( filters.interactions && filters.css ) {
		return __( 'No elements on this page have interactions or Custom CSS.', 'elementor' );
	}

	if ( filters.interactions ) {
		return __( 'No elements on this page have interactions.', 'elementor' );
	}

	return __( 'No elements on this page have Custom CSS.', 'elementor' );
};

export const mountReactStructureFilterPopover = ( { button, emptyContainer } ) => {
	const { createElement } = window.React;
	const { createRoot, createPortal } = window.ReactDOM;
	const { FilterIcon } = window.elementorV2.icons;
	const { Link, Stack, Switch, Typography } = window.elementorV2.ui;
	const { ThemeProvider } = window.elementorV2.editorUi;
	const ControlFormLabel =
		window.elementorV2?.editorControls?.ControlFormLabel ||
		( ( props ) => createElement( 'span', props, props.children ) );

	const optionLabels = {
		interactions: __( 'Interactions', 'elementor' ),
		css: __( 'Custom CSS', 'elementor' ),
	};

	const popover = document.createElement( 'div' );
	popover.id = 'elementor-navigator-structure-filter-popover';
	popover.setAttribute( 'popover', 'auto' );
	popover.className = 'elementor-navigator__structure-filter-popover';

	const mountTarget = document.createElement( 'div' );
	popover.append( mountTarget );

	const root = createRoot( mountTarget );
	let emptyMessage = '';
	let lastRenderKey = '';

	const renderGroup = ( title, className, renderRows ) => {
		return createElement(
			'fieldset',
			{ className: `elementor-navigator__structure-filter-group ${ className }` },
			createElement(
				Typography,
				{
					component: 'legend',
					variant: 'caption',
					color: 'text.primary',
					fontWeight: 'bold',
				},
				title
			),
			...Object.entries( optionLabels ).map( ( [ kind, text ] ) => {
				const name = createElement( ControlFormLabel, { component: 'span' }, text );

				return createElement( 'label', { key: kind }, ...renderRows( kind, name ) );
			} )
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

		const indications = renderGroup(
			__( 'Show badges', 'elementor' ),
			'elementor-navigator__structure-indication-options',
			( kind, name ) => [
				name,
				createElement( Switch, {
					size: 'small',
					checked: indicationVisibility[ kind ],
					inputProps: { role: 'switch' },
					onChange: ( event ) => {
						setIndicationVisibility( kind, event.target.checked );
						lastRenderKey = '';
						render();
						scheduleStructureIndicationsSync();
					},
				} ),
			]
		);

		const filterOptions = renderGroup(
			__( 'Filter tree', 'elementor' ),
			'elementor-navigator__structure-checkbox-options',
			( kind, name ) => [
				createElement( 'input', {
					type: 'checkbox',
					checked: filters[ kind ],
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
				name,
			]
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
			createElement( ThemeProvider, null, icon, indications, createElement( 'hr' ), filterOptions, emptyState )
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