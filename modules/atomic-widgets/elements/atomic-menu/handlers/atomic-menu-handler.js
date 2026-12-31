import { register } from '@elementor/frontend-handlers';
import { Alpine } from '@elementor/alpinejs';
import { getAnchorId } from './url-matcher';
import { getItems, getToggle, getItemsId, resolveItemsId, getFirstFocusable } from './utils';

const scrollLockOwners = new Set();

const isPinned = ( element ) => {
	for ( let current = element; current && current !== document.documentElement; current = current.parentElement ) {
		const { position } = getComputedStyle( current );

		if ( 'fixed' === position || 'sticky' === position ) {
			return true;
		}
	}

	return false;
};

const isEditMode = () => Boolean( window.elementorFrontend?.isEditMode?.() );

const isSamePageAnchorClick = ( event, menu ) => {
	if ( event.defaultPrevented || Boolean( event.button ) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ) {
		return false;
	}

	const target = event.target instanceof Element ? event.target : event.target?.parentElement;
	const link = target?.closest( 'a[href]' );

	if ( ! link || ! getItems( menu )?.contains( link ) || link.hasAttribute( 'download' ) ) {
		return false;
	}

	const linkTarget = link.getAttribute( 'target' )?.toLowerCase();

	if ( linkTarget && '_self' !== linkTarget ) {
		return false;
	}

	return Boolean( getAnchorId( link.getAttribute( 'href' ) ) );
};

register( {
	elementType: 'e-menu',
	id: 'e-menu-handler',
	callback: ( { element } ) => {
		const menuId = element.dataset.id;

		Alpine.data( `eMenu${ menuId }`, () => ( {
			open: false,

			init() {
				const items = getItems( this.$el );

				if ( items && ! items.id ) {
					items.id = getItemsId( menuId );
				}

				this.$watch( 'open', () => this.syncOverlayScroll() );
				this.syncHorizontalOverflow();

				if ( items && 'undefined' !== typeof ResizeObserver ) {
					this.overflowObserver = new ResizeObserver( () => this.syncHorizontalOverflow() );
					this.overflowObserver.observe( items );
				}
			},

			syncHorizontalOverflow() {
				const items = getItems( this.$el );

				if ( ! items ) {
					return;
				}

				if ( 'true' !== this.$el.dataset.eHorizontalScroll ) {
					items.removeAttribute( 'data-e-overflowing' );

					return;
				}

				const first = items.firstElementChild;
				const last = items.lastElementChild;

				if ( ! first || ! last ) {
					items.removeAttribute( 'data-e-overflowing' );

					return;
				}

				const firstRect = first.getBoundingClientRect();
				const lastRect = last.getBoundingClientRect();
				const contentWidth = Math.max( firstRect.right, lastRect.right ) - Math.min( firstRect.left, lastRect.left );
				const overflowing = items.scrollWidth > items.clientWidth || contentWidth > items.clientWidth + 1;

				if ( overflowing ) {
					items.setAttribute( 'data-e-overflowing', 'true' );
				} else {
					items.removeAttribute( 'data-e-overflowing' );
				}
			},

			isScrollableOverlay() {
				const toggle = getToggle( this.$el );

				return 'overlay' === this.$el.dataset.eCollapsedPosition &&
					!! toggle && 'none' !== getComputedStyle( toggle ).display;
			},

			syncOverlayScroll() {
				const root = document.documentElement;

				if ( ! this.open || ! this.isScrollableOverlay() || ! isPinned( this.$el ) ) {
					this.$el.style.removeProperty( '--e-menu-items-top' );

					if ( scrollLockOwners.delete( this.$el ) && 0 === scrollLockOwners.size ) {
						root.style.removeProperty( 'overflow' );
					}

					return;
				}

				this.$el.style.setProperty( '--e-menu-items-top', `${ Math.max( 0, this.$el.getBoundingClientRect().bottom ) }px` );

				if ( ! isEditMode() ) {
					scrollLockOwners.add( this.$el );
					root.style.setProperty( 'overflow', 'hidden' );
				}
			},

			destroy() {
				this.overflowObserver?.disconnect();
				this.overflowObserver = null;
				this.open = false;
				this.syncOverlayScroll();
			},

			close( { restoreFocus = false } = {} ) {
				if ( ! this.open ) {
					return;
				}

				this.open = false;
				this.syncOverlayScroll();

				if ( restoreFocus ) {
					getToggle( this.$el )?.focus();
				}
			},

			root: {
				':data-e-open'() {
					return this.open ? 'true' : undefined;
				},
				'@click'( event ) {
					if ( this.open && ! isEditMode() && isSamePageAnchorClick( event, this.$el ) ) {
						this.close();
					}
				},
				'@resize.window'() {
					if ( this.open ) {
						this.syncOverlayScroll();
					}

					this.syncHorizontalOverflow();
				},
				'@keydown.escape.window'() {
					this.close( { restoreFocus: true } );
				},
				'@click.outside'() {
					if ( 'overlay' === this.$el.dataset.eCollapsedPosition ) {
						this.close();
					}
				},
			},

			toggle: {
				'@click'( event ) {
					this.open = ! this.open;

					const isKeyboardActivation = 0 === event?.detail;

					if ( this.open && isKeyboardActivation ) {
						this.$nextTick( () => getFirstFocusable( getItems( this.$root ) )?.focus() );
					}
				},
				':aria-expanded'() {
					return this.open ? 'true' : 'false';
				},
				':aria-controls'() {
					return resolveItemsId( this.$root, menuId );
				},
				':aria-label'() {
					if ( this.$el.dataset.eCustomLabel ) {
						return this.$el.getAttribute( 'aria-label' );
					}

					const { eLabelOpen, eLabelClose } = this.$el.dataset;

					return this.open ? eLabelClose : eLabelOpen;
				},
			},
		} ) );
	},
} );
