import { scheduleStructureIndicationsSync } from './sync';
import {
	getIndicationVisibility,
	getStructureFilters,
	setIndicationVisibility,
	setStructureFilters,
} from './state';

const getEmptyMessage = ( filters ) => {
	if ( filters.interactions && filters.css ) {
		return __( 'No elements on this page have Interactions or Custom CSS.', 'elementor' );
	}

	if ( filters.interactions ) {
		return __( 'No elements on this page have Interactions.', 'elementor' );
	}

	return __( 'No elements on this page have Custom CSS.', 'elementor' );
};

export const mountStructureIndicationsFilterUi = ( layoutView ) => {
	const header = layoutView.el.querySelector( '#elementor-navigator__header' );

	if ( ! header || header.querySelector( '.elementor-navigator__structure-filter' ) ) {
		return;
	}

	const button = document.createElement( 'button' );
	button.type = 'button';
	button.className = 'elementor-navigator__structure-filter';
	button.setAttribute( 'aria-expanded', 'false' );
	button.setAttribute(
		'aria-label',
		__( 'Structure filters and indications', 'elementor' )
	);
	button.innerHTML = '<i class="eicon-filter" aria-hidden="true"></i>';

	const popover = document.createElement( 'div' );
	popover.id = 'elementor-navigator-structure-filter-popover';
	popover.setAttribute( 'popover', 'auto' );
	popover.className = 'elementor-navigator__structure-filter-popover';
	popover.setAttribute( 'hidden', '' );

	const renderPopover = () => {
		const indicationVisibility = getIndicationVisibility();
		const filters = getStructureFilters();

		popover.innerHTML = `
			<fieldset class="elementor-navigator__structure-filter-group">
				<legend>${ __( 'Show indications', 'elementor' ) }</legend>
				<label>
					<span>${ __( 'Interactions', 'elementor' ) }</span>
					<input type="checkbox" data-kind="indication" data-name="interactions" ${ indicationVisibility.interactions ? 'checked' : '' } />
				</label>
				<label>
					<span>${ __( 'Custom CSS', 'elementor' ) }</span>
					<input type="checkbox" data-kind="indication" data-name="css" ${ indicationVisibility.css ? 'checked' : '' } />
				</label>
			</fieldset>
			<hr />
			<fieldset class="elementor-navigator__structure-filter-group">
				<legend>${ __( 'Filter structure items', 'elementor' ) }</legend>
				<label>
					<span>${ __( 'Interactions', 'elementor' ) }</span>
					<input type="checkbox" data-kind="filter" data-name="interactions" ${ filters.interactions ? 'checked' : '' } />
				</label>
				<label>
					<span>${ __( 'Custom CSS', 'elementor' ) }</span>
					<input type="checkbox" data-kind="filter" data-name="css" ${ filters.css ? 'checked' : '' } />
				</label>
			</fieldset>
		`;
	};

	popover.addEventListener( 'change', ( event ) => {
		const input = event.target;

		if ( ! input?.dataset?.kind ) {
			return;
		}

		if ( 'indication' === input.dataset.kind ) {
			setIndicationVisibility( input.dataset.name, input.checked );
		}

		if ( 'filter' === input.dataset.kind ) {
			setStructureFilters( {
				...getStructureFilters(),
				[ input.dataset.name ]: input.checked,
			} );
		}

		renderPopover();
		scheduleStructureIndicationsSync();
	} );

	button.addEventListener( 'click', () => {
		const isOpen = ! popover.hasAttribute( 'hidden' );

		if ( isOpen ) {
			popover.setAttribute( 'hidden', '' );
			button.setAttribute( 'aria-expanded', 'false' );
			return;
		}

		renderPopover();
		popover.removeAttribute( 'hidden' );
		button.setAttribute( 'aria-expanded', 'true' );
	} );

	document.addEventListener( 'click', ( event ) => {
		if ( popover.hasAttribute( 'hidden' ) ) {
			return;
		}

		if ( popover.contains( event.target ) || button.contains( event.target ) ) {
			return;
		}

		popover.setAttribute( 'hidden', '' );
		button.setAttribute( 'aria-expanded', 'false' );
	} );

	const closeButton = header.querySelector( '#elementor-navigator__close' );
	header.insertBefore( button, closeButton );
	header.appendChild( popover );

	const list = layoutView.el.querySelector( '#elementor-navigator__elements' );
	let emptyState = list.querySelector( '.elementor-navigator__structure-filter-empty' );

	if ( ! emptyState ) {
		emptyState = document.createElement( 'div' );
		emptyState.className = 'elementor-navigator__structure-filter-empty';
		emptyState.setAttribute( 'hidden', '' );
		list.appendChild( emptyState );
	}

	window.addEventListener( 'elementor/navigator/structure-indications/synced', ( event ) => {
		const { detail } = event;
		const filters = getStructureFilters();
		const isFiltering = detail.isFiltering;

		button.classList.toggle( 'elementor-navigator__structure-filter--active', isFiltering );
		button.title = isFiltering
			? __( 'Structure filters active', 'elementor' )
			: __( 'Structure filters and indications', 'elementor' );

		const expandAll = header.querySelector( '#elementor-navigator__toggle-all' );

		if ( expandAll ) {
			expandAll.disabled = isFiltering;
		}

		if ( isFiltering && 0 === detail.matchCount ) {
			emptyState.innerHTML = `
				<p>${ getEmptyMessage( filters ) }</p>
				<button type="button" class="elementor-navigator__structure-filter-clear">${ __( 'Clear filters', 'elementor' ) }</button>
			`;
			emptyState.removeAttribute( 'hidden' );
		} else {
			emptyState.setAttribute( 'hidden', '' );
		}
	} );

	emptyState.addEventListener( 'click', ( event ) => {
		if ( ! event.target.closest( '.elementor-navigator__structure-filter-clear' ) ) {
			return;
		}

		setStructureFilters( { interactions: false, css: false } );
		scheduleStructureIndicationsSync();
		renderPopover();
	} );

};