import { addIndicationBadges } from '../badges';
import { BADGES_CLASS, renderRowBadges } from './row-badges';
import { type LegacyLayout, type LegacyView, type NavigatorLayout, type StructureFilter } from './types';

const HEADER_SLOT_ID = 'elementor-navigator__header__actions';
const FOOTER_SLOT_CLASS = 'elementor-navigator__structure-filter-empty-host';
const FILTER_ACTIVE_CLASS = 'elementor-navigator--structure-filter-active';
const ROW_SELECTOR = '.elementor-navigator__item, .elementor-navigator__element';
const EXPANSION_CONTROLS = '.elementor-navigator__element__list-toggle, #elementor-navigator__toggle-all';

function forEachRow( view: LegacyView | undefined, callback: ( row: LegacyView ) => void ) {
	view?.children?.each( ( child ) => {
		callback( child );
		forEachRow( child, callback );
	} );
}

function applyFilterToRow( row: LegacyView, { isActive, matchIds, contextIds }: StructureFilter ) {
	const id = row.model.get( 'id' ) as string;
	const item = row.el.querySelector( ':scope > .elementor-navigator__item' );
	const isMatch = isActive && matchIds.has( id );
	const isContext = isActive && contextIds.has( id );

	row.el.classList.toggle(
		'elementor-navigator__element--structure-filter-hidden',
		isActive && ! isMatch && ! isContext
	);
	row.el.classList.toggle( 'elementor-navigator__element--structure-filter-ancestor', isContext );
	item?.classList.toggle( 'elementor-navigator__item--structure-filter-context', isContext && ! isMatch );

	// Ancestors of a match stay open, so the match is visible.
	if ( isContext ) {
		row.toggleList?.( true );
	}
}

function getOrCreateSlot(
	parent: Element,
	selector: string,
	create: () => HTMLElement,
	place: ( slot: HTMLElement ) => void
) {
	let slot = parent.querySelector< HTMLElement >( selector );

	if ( ! slot ) {
		slot = create();
		place( slot );
	}

	return slot;
}

// Lets this package add badges, a header filter and an empty state to the legacy Structure panel through its public
// views and DOM, so the legacy navigator code stays as it is.
export function createNavigatorAdapter( layout: LegacyLayout ) {
	let filter: StructureFilter | null = null;

	const getRoot = () => layout.elements.currentView;
	const getElementsHost = () => layout.el.querySelector< HTMLElement >( '#elementor-navigator__elements' );
	const getToggleAll = () => layout.el.querySelector< HTMLButtonElement >( '#elementor-navigator__toggle-all' );

	// While filtering, ancestors of matches stay expanded, so the expand controls do nothing.
	const blockExpansion = ( event: Event ) => {
		if ( filter?.isActive && ( event.target as Element | null )?.closest?.( EXPANSION_CONTROLS ) ) {
			event.stopPropagation();
			event.preventDefault();
		}
	};

	layout.el.addEventListener( 'click', blockExpansion, true );

	const navigatorLayout: NavigatorLayout = {
		getRootModel: () => getRoot()?.model ?? null,

		getHeaderActionsElement: () => {
			const header = layout.el.querySelector< HTMLElement >( '#elementor-navigator__header' ) as HTMLElement;

			return getOrCreateSlot(
				header,
				`#${ HEADER_SLOT_ID }`,
				() => Object.assign( document.createElement( 'span' ), { id: HEADER_SLOT_ID } ),
				( slot ) => {
					const closeButton = header.querySelector( '#elementor-navigator__close' );

					if ( closeButton ) {
						closeButton.before( slot );
					} else {
						header.append( slot );
					}
				}
			);
		},

		getElementsFooterElement: () => {
			const host = getElementsHost() as HTMLElement;

			return getOrCreateSlot(
				host,
				`:scope > .${ FOOTER_SLOT_CLASS }`,
				() => Object.assign( document.createElement( 'div' ), { className: FOOTER_SLOT_CLASS } ),
				( slot ) => host.append( slot )
			);
		},

		refreshElementBadges: () =>
			forEachRow( getRoot(), ( row ) => renderRowBadges( row, ( model ) => addIndicationBadges( [], model ) ) ),

		applyStructureFilter: ( newFilter ) => {
			filter = newFilter;

			layout.el.closest( '#elementor-navigator' )?.classList.toggle( FILTER_ACTIVE_CLASS, newFilter.isActive );

			const toggleAll = getToggleAll();

			if ( toggleAll ) {
				toggleAll.disabled = newFilter.isActive;
			}

			forEachRow( getRoot(), ( row ) => applyFilterToRow( row, newFilter ) );
		},

		// Rows are rendered again when their element changes, and new rows appear when elements are added.
		onRowsChange: ( callback ) => {
			const host = getElementsHost();

			if ( ! host ) {
				return () => {};
			}

			const observer = new MutationObserver( ( mutations ) => {
				const hasNewRows = mutations.some(
					( { target, addedNodes } ) =>
						! ( target as Element ).closest?.( `.${ BADGES_CLASS }` ) &&
						Array.from( addedNodes ).some(
							( node ) => node instanceof Element && node.matches( ROW_SELECTOR )
						)
				);

				if ( hasNewRows ) {
					callback();
				}
			} );

			observer.observe( host, { childList: true, subtree: true } );

			return () => observer.disconnect();
		},
	};

	return {
		layout: navigatorLayout,
		dispose: () => layout.el.removeEventListener( 'click', blockExpansion, true ),
	};
}
