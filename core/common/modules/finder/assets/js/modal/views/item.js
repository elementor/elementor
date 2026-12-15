import { EditorOneEventManager } from 'elementor-editor-utils/editor-one-events';

export default class extends Marionette.ItemView {
	className() {
		return 'elementor-finder__results__item';
	}

	getTemplate() {
		return '#tmpl-elementor-finder__results__item';
	}

	events() {
		this.$el[ 0 ].addEventListener( 'click', this.onClick.bind( this ), true );
	}

	trackResultSelect() {
		const title = this.model.get( 'title' );
		EditorOneEventManager.sendFinderResultSelect( title );
	}

	onClick( e ) {
		const lockOptions = this.model.get( 'lock' );

		if ( ! lockOptions?.is_locked ) {
			this.trackResultSelect();

			// Open elementor-app URLs in the app overlay instead of navigating away.
			const event = this.model.get( 'event' );

			if ( event ) {
				e.preventDefault();
				e.stopImmediatePropagation();
				$e.run( 'finder/close' );
				window.dispatchEvent( new CustomEvent( event.name, { detail: event.detail } ) );
				return;
			}

			const url = this.model.get( 'url' ) || '';
			if ( url.includes( 'page=elementor-app' ) && window.$e ) {
				e.preventDefault();
				e.stopImmediatePropagation();
				$e.run( 'finder/close' );
				$e.run( 'app/open', { url } );
			}
			return;
		}

		e.preventDefault();
		e.stopImmediatePropagation();

		elementorCommon.dialogsManager.createWidget( 'confirm', {
			id: 'elementor-finder__lock-dialog',
			headerMessage: lockOptions.content.heading,
			message: lockOptions.content.description,
			position: {
				my: 'center center',
				at: 'center center',
			},
			strings: {
				confirm: lockOptions.button.text,
				cancel: __( 'Cancel', 'elementor' ),
			},
			onConfirm: () => {
				this.trackResultSelect();
				const link = this.replaceLockLinkPlaceholders( lockOptions.button.url );

				window.open( link, '_blank' );
			},
		} ).show();
	}

	replaceLockLinkPlaceholders( link ) {
		return link
			.replace( /%%utm_source%%/g, 'finder' )
			.replace( /%%utm_medium%%/g, 'wp-dash' );
	}
}
