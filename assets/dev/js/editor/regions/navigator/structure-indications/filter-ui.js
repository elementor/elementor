import { isStructureCustomCssAvailable } from './feature';
import { scheduleStructureIndicationsSync } from './sync';
import {
	canUseReactFilterPopover,
	mountReactStructureFilterEmptyHost,
	mountReactStructureFilterPopover,
} from './filter-popover-react';
import {
	getIndicationVisibility,
	getStructureFilters,
	setIndicationVisibility,
	setStructureFilters,
} from './state';

const clearStructureFilters = () => {
	setStructureFilters( { interactions: false, css: false } );
	scheduleStructureIndicationsSync();
};

const renderPlainEmptyState = ( emptyContainer, emptyMessage ) => {
	emptyContainer.innerHTML = emptyMessage
		? `<div class="elementor-navigator__structure-filter-empty">
			<span class="elementor-navigator__structure-filter-empty__icon" aria-hidden="true">
				<i class="eicon-filter"></i>
			</span>
			<p class="elementor-navigator__structure-filter-empty__title">${ __( 'No matching elements', 'elementor' ) }</p>
			<p class="elementor-navigator__structure-filter-empty__message">${ emptyMessage }</p>
			<button type="button" class="elementor-navigator__structure-filter-clear">${ __( 'Clear filters', 'elementor' ) }</button>
		</div>`
		: '';

	emptyContainer.toggleAttribute( 'hidden', ! emptyMessage );
};

const getEmptyMessage = ( filters ) => {
	if ( filters.interactions && filters.css ) {
		return __( 'No elements on this page have Interactions or Custom CSS.', 'elementor' );
	}

	if ( filters.interactions ) {
		return __( 'No elements on this page have Interactions.', 'elementor' );
	}

	return __( 'No elements on this page have Custom CSS.', 'elementor' );
};

const mountPlainStructureFilterPopover = ( host, button, emptyContainer ) => {
	const popover = document.createElement( 'div' );
	popover.id = 'elementor-navigator-structure-filter-popover';
	popover.setAttribute( 'popover', 'auto' );
	popover.className = 'elementor-navigator__structure-filter-popover';

	button.innerHTML = '<i class="eicon-filter" aria-hidden="true"></i>';
	button.setAttribute( 'popovertarget', popover.id );
	button.setAttribute( 'aria-label', __( 'Structure filters and indicators', 'elementor' ) );

	const renderCustomCssIndicationRow = ( indicationVisibility ) => (
		isStructureCustomCssAvailable()
			? `<label>
					<span>${ __( 'Custom CSS', 'elementor' ) }</span>
					<input type="checkbox" role="switch" data-kind="indication" data-name="css" ${ indicationVisibility.css ? 'checked' : '' } />
				</label>`
			: ''
	);

	const renderCustomCssFilterRow = ( filters ) => (
		isStructureCustomCssAvailable()
			? `<label>
					<input type="checkbox" data-kind="filter" data-name="css" ${ filters.css ? 'checked' : '' } />
					<span>${ __( 'Custom CSS', 'elementor' ) }</span>
				</label>`
			: ''
	);

	const renderPopover = () => {
		const indicationVisibility = getIndicationVisibility();
		const filters = getStructureFilters();

		popover.innerHTML = `
			<div class="elementor-navigator__structure-filter-group elementor-navigator__structure-indication-options">
				<p class="elementor-navigator__structure-filter-group__title">${ __( 'Show indications', 'elementor' ) }</p>
				<label>
					<span>${ __( 'Interactions', 'elementor' ) }</span>
					<input type="checkbox" role="switch" data-kind="indication" data-name="interactions" ${ indicationVisibility.interactions ? 'checked' : '' } />
				</label>
				${ renderCustomCssIndicationRow( indicationVisibility ) }
			</div>
			<hr />
			<div class="elementor-navigator__structure-filter-group elementor-navigator__structure-checkbox-options">
				<p class="elementor-navigator__structure-filter-group__title">${ __( 'Filter structure items', 'elementor' ) }</p>
				<label>
					<input type="checkbox" data-kind="filter" data-name="interactions" ${ filters.interactions ? 'checked' : '' } />
					<span>${ __( 'Interactions', 'elementor' ) }</span>
				</label>
				${ renderCustomCssFilterRow( filters ) }
			</div>
		`;
	};

	popover.addEventListener( 'change', ( event ) => {
		const input = event.target;

		if ( ! input?.dataset?.kind ) {
			return;
		}

		if ( 'indication' === input.dataset.kind ) {
			setIndicationVisibility( input.dataset.name, input.checked );
			scheduleStructureIndicationsSync();
		} else if ( 'filter' === input.dataset.kind ) {
			setStructureFilters( {
				...getStructureFilters(),
				[ input.dataset.name ]: input.checked,
			} );
			scheduleStructureIndicationsSync();
		}
	} );

	popover.addEventListener( 'toggle', ( event ) => {
		button.setAttribute( 'aria-expanded', String( 'open' === event.newState ) );
		button.classList.toggle(
			'elementor-navigator__structure-filter--selected',
			'open' === event.newState,
		);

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

		const bounds = button.getBoundingClientRect();
		const viewportWidth = document.documentElement.clientWidth;
		const rtl = 'rtl' === getComputedStyle( button ).direction;
		const left = rtl ? `${ bounds.left }px` : `${ bounds.right }px - var(--e-editor-navigator-structure-filter-width)`;

		popover.style.left = `clamp(8px, ${ left }, ${ viewportWidth }px - var(--e-editor-navigator-structure-filter-width) - 8px)`;
		popover.style.top = `clamp(8px, ${ bounds.bottom + 6 }px, 100dvh - 225px)`;
		renderPopover();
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

	const setEmptyMessage = ( message ) => {
		renderPlainEmptyState( emptyContainer, message );
	};

	renderPopover();

	return {
		popover,
		setEmptyMessage,
		rerender: renderPopover,
		updateControlChrome: ( isFiltering ) => {
			const title = isFiltering
				? __( 'Structure filters active', 'elementor' )
				: __( 'Structure filters and indicators', 'elementor' );

			button.title = title;
			button.classList.toggle( 'elementor-navigator__structure-filter--selected', isFiltering || 'true' === button.getAttribute( 'aria-expanded' ) );

			if ( isFiltering ) {
				button.setAttribute( 'aria-description', title );
			} else {
				button.removeAttribute( 'aria-description' );
			}
		},
	};
};

const createFilterHost = ( header, closeButton ) => {
	const host = document.createElement( 'span' );
	host.className = 'elementor-navigator__structure-filter-host';
	header.insertBefore( host, closeButton );

	return host;
};

export const mountStructureIndicationsFilterUi = ( layoutView ) => {
	const navigatorRoot = document.getElementById( 'elementor-navigator' );
	const header = layoutView.el.querySelector( '#elementor-navigator__header' );

	if ( ! header || navigatorRoot?.querySelector( '.elementor-navigator__structure-filter-host' ) ) {
		return;
	}

	const closeButton = header.querySelector( '#elementor-navigator__close' );
	const host = createFilterHost( header, closeButton );
	let button = null;

	if ( ! canUseReactFilterPopover() ) {
		button = document.createElement( 'button' );
		button.type = 'button';
		button.className = 'elementor-navigator__structure-filter';
		button.setAttribute( 'aria-expanded', 'false' );
		host.appendChild( button );
	}

	const list = layoutView.el.querySelector( '#elementor-navigator__elements' );
	let emptyContainer = list.querySelector( '.elementor-navigator__structure-filter-empty-host' );

	if ( ! emptyContainer ) {
		emptyContainer = document.createElement( 'div' );
		emptyContainer.className = 'elementor-navigator__structure-filter-empty-host';
		emptyContainer.setAttribute( 'hidden', '' );
		list.appendChild( emptyContainer );
	}

	let unmountReactEmptyHost = null;
	let usesReactEmptyHost = false;

	const mountEmptyHost = () => {
		if ( ! canUseReactFilterPopover() || ! window.elementorV2?.editorNavigatorIndications?.mountStructureFilterEmptyHost ) {
			usesReactEmptyHost = false;
			return;
		}

		unmountReactEmptyHost?.();
		emptyContainer.replaceChildren();
		unmountReactEmptyHost = mountReactStructureFilterEmptyHost( emptyContainer, list );
		usesReactEmptyHost = true;
	};

	emptyContainer.addEventListener( 'click', ( event ) => {
		if ( usesReactEmptyHost || ! event.target.closest( '.elementor-navigator__structure-filter-clear' ) ) {
			return;
		}

		event.preventDefault();
		clearStructureFilters();
		popoverView.rerender?.();
	} );

	mountEmptyHost();

	const mountPopoverView = () => (
		canUseReactFilterPopover()
			? mountReactStructureFilterPopover( { host } )
			: mountPlainStructureFilterPopover( host, button, emptyContainer )
	);

	let popoverView = mountPopoverView();

	if ( popoverView.popover ) {
		header.appendChild( popoverView.popover );
	}

	if ( ! canUseReactFilterPopover() ) {
		const waitForEds = window.setInterval( () => {
			if ( ! canUseReactFilterPopover() ) {
				return;
			}

			window.clearInterval( waitForEds );
			popoverView.popover?.remove();
			host.replaceChildren();
			button = null;
			popoverView = mountReactStructureFilterPopover( { host } );
			mountEmptyHost();
		}, 200 );

		window.setTimeout( () => window.clearInterval( waitForEds ), 20000 );
	}

	window.addEventListener( 'elementor/navigator/structure-indications/synced', ( event ) => {
		const { detail } = event;
		const filters = getStructureFilters();
		const isFiltering = detail.isFiltering;
		const emptyMessage = isFiltering && 0 === detail.matchCount ? getEmptyMessage( filters ) : '';

		popoverView.updateControlChrome?.( isFiltering );

		if ( ! usesReactEmptyHost ) {
			popoverView.setEmptyMessage?.( emptyMessage );
			renderPlainEmptyState( emptyContainer, emptyMessage );
			list.classList.toggle( 'elementor-navigator__elements--structure-filter-empty', !! emptyMessage );
		}

		const expandAll = header.querySelector( '#elementor-navigator__toggle-all' );

		if ( expandAll ) {
			expandAll.disabled = isFiltering;
		}
	} );
};
