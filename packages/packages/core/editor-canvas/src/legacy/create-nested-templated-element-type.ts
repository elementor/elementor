import { ELEMENT_STYLE_CHANGE_EVENT, type V1ElementModelProps } from '@elementor/editor-elements';

import { computeHtmlTag } from '../renderers/compute-html-tag';
import { type DomRenderer } from '../renderers/create-dom-renderer';
import { signalizedProcess } from '../utils/signalized-process';
import { bindProPromotionActions, unbindProPromotionActions } from './bind-pro-promotion-actions';
import { createPendingElement } from './create-pending-element';
import { canBeTemplated, type TemplatedElementConfig } from './create-templated-element-type';
import { getElementPlaceholder, withoutPlaceholderBehaviors } from './element-placeholder';
import { addElementRenderContext } from './element-render-context';
import {
	createAfterRender,
	createBeforeRender,
	rerenderExistingChildren,
	setupTwigRenderer,
	waitForChildrenToComplete,
} from './twig-rendering-utils';
import {
	type ElementModel,
	type ElementType,
	type ElementView,
	type LegacyWindow,
	type NestedTemplatedElementViewClass,
} from './types';

export type NestedTemplatedElementConfig = TemplatedElementConfig & {
	allowed_child_types?: string[];
	support_nesting: boolean;
};

export type ModelExtensions = Record< string, unknown >;

const STYLES_REFERENCE_UNTRACKED = Symbol( 'styles-reference-untracked' );

export type CreateNestedTemplatedElementTypeOptions = {
	type: string;
	renderer: DomRenderer;
	element: NestedTemplatedElementConfig;
	modelExtensions?: ModelExtensions;
};

export function canBeNestedTemplated(
	element: Partial< NestedTemplatedElementConfig >
): element is NestedTemplatedElementConfig {
	return canBeTemplated( element ) && 'support_nesting' in element && !! element.support_nesting;
}

export function createNestedTemplatedElementType( {
	type,
	renderer,
	element,
	modelExtensions,
}: CreateNestedTemplatedElementTypeOptions ): typeof ElementType {
	const legacyWindow = window as unknown as LegacyWindow;

	return class extends legacyWindow.elementor.modules.elements.types.Base {
		getType() {
			return type;
		}

		getView() {
			return createNestedTemplatedElementView( { type, renderer, element } );
		}

		getModel() {
			const BaseModel = legacyWindow.elementor.modules.elements.models.AtomicElementBase;

			if ( modelExtensions && Object.keys( modelExtensions ).length > 0 ) {
				return BaseModel.extend( modelExtensions ) as typeof BaseModel;
			}

			return BaseModel;
		}
	};
}

export function buildEditorAttributes( model: ElementView[ 'model' ] ): string {
	const id = model.get( 'id' );
	const originId = model.get( 'originId' );
	const cid = model.cid ?? '';
	const isDecorative = model.get( 'editor_settings' )?.decorative === true;

	const attrs: Record< string, string > = {
		'data-model-cid': cid,
		'data-interaction-id': originId ?? id,
		'x-ignore': 'true',
		...( isDecorative ? { 'data-e-decorative': 'true' } : {} ),
	};

	return Object.entries( attrs )
		.map( ( [ key, value ] ) => `${ key }="${ value }"` )
		.join( ' ' );
}

function buildEditorClasses( model: { get: ( key: 'id' ) => string } ): string {
	const id = model.get( 'id' );

	return [ 'elementor-element', 'elementor-element-edit-mode', `elementor-element-${ id }` ].join( ' ' );
}

type CreateNestedTemplatedElementViewOptions = Omit< CreateNestedTemplatedElementTypeOptions, 'modelExtensions' >;

export function createNestedTemplatedElementView( {
	type,
	renderer,
	element,
}: CreateNestedTemplatedElementViewOptions ): NestedTemplatedElementViewClass {
	const legacyWindow = window as unknown as LegacyWindow;

	const { templateKey, baseStylesDictionary, resolveProps, defaultHtmlTag, htmlTagFollowsLink } = setupTwigRenderer( {
		type,
		renderer,
		element,
	} );

	const AtomicElementBaseView = legacyWindow.elementor.modules.elements.views.createAtomicElementBase( type );
	const parentRenderChildren = AtomicElementBaseView.prototype._renderChildren;
	const parentOpenEditingPanel = AtomicElementBaseView.prototype._openEditingPanel;
	const parentAddElement = AtomicElementBaseView.prototype.addElement;
	const parentBehaviors = AtomicElementBaseView.prototype.behaviors;
	const parentGetContextMenuGroups = AtomicElementBaseView.prototype.getContextMenuGroups;

	return AtomicElementBaseView.extend( {
		_abortController: null as AbortController | null,
		_lastResolvedSettingsHash: null as string | null,
		_lastRenderedStyles: STYLES_REFERENCE_UNTRACKED as typeof STYLES_REFERENCE_UNTRACKED | ElementModel[ 'styles' ],
		_domUpdateWasSkipped: false,
		_placeholder: null as string | null,

		template: false,

		// Marionette builds behaviors before Backbone assigns `this.model`.
		behaviors() {
			const behaviors = parentBehaviors.call( this );
			const model = this.model ?? this.options?.model;

			return model && getElementPlaceholder( model ) !== null
				? withoutPlaceholderBehaviors( behaviors )
				: behaviors;
		},

		getContextMenuGroups() {
			const groups = parentGetContextMenuGroups.call( this );

			return this._placeholder !== null ? groups.filter( ( group ) => group.name !== 'save' ) : groups;
		},

		attributes() {
			return {
				'data-model-cid': this.model.cid,
			};
		},

		getTemplateType() {
			return 'twig';
		},

		invalidateRenderCache() {
			this._lastResolvedSettingsHash = null;
		},

		renderOnChange() {
			this.render();
		},

		render() {
			this._abortController?.abort();
			this._abortController = new AbortController();

			const process = signalizedProcess( this._abortController.signal )
				.then( () => this._beforeRender() )
				.then( () => this._renderTemplate() )
				// Dispatch the render event after the template is ready
				.then( () => this._onTemplateReady() )
				.then( () => this._renderChildren() )
				.then( () => this._afterRender() );

			this._currentRenderPromise = process.execute();

			return this._currentRenderPromise;
		},

		_beforeRender() {
			createBeforeRender( this );
		},

		_onTemplateReady() {
			this.dispatchPreviewEvent( 'elementor/element/render' );
		},

		_afterRender() {
			if ( this._placeholder ) {
				bindProPromotionActions( this );
			} else {
				unbindProPromotionActions( this );
			}

			createAfterRender( this );
			this.dispatchPreviewEvent( 'elementor/element/rendered' );

			requestAnimationFrame( () => {
				this._initAlpine();
			} );

			this.model.trigger( 'render:complete' );
			this._notifyStylesChanged();
		},

		// `document/elements/create` fires before the nested template has fully painted, so the
		// styles provider rebuilds CSS too early and misses the new local class IDs. Dispatching
		// ELEMENT_STYLE_CHANGE_EVENT here — after the template and all children are in the DOM —
		// gives the provider a second chance to regenerate CSS against the live class names.
		//
		// The reference-equality guard prevents a parent re-render from emitting one event per
		// unchanged descendant. Use a sentinel for the initial state — otherwise elements with no
		// local styles (undefined === undefined) would never notify, and descendants like e-heading
		// that rely on this post-paint refresh would lose their CSS after detach.
		_notifyStylesChanged() {
			const styles = this.model.get( 'styles' );

			if ( this._lastRenderedStyles !== STYLES_REFERENCE_UNTRACKED && styles === this._lastRenderedStyles ) {
				return;
			}

			this._lastRenderedStyles = styles;

			window.dispatchEvent( new CustomEvent( ELEMENT_STYLE_CHANGE_EVENT ) );
		},

		async _renderTemplate() {
			const model = this.model;

			this.triggerMethod( 'before:render:template' );
			this._syncPlaceholder();

			const process = signalizedProcess( this._abortController?.signal as AbortSignal )
				.then( ( _, signal ) => {
					const settings = model.get( 'settings' ).toJSON();
					return resolveProps( {
						props: settings,
						signal,
						renderContext: this.getResolverRenderContext?.(),
					} );
				} )
				.then( async ( settings, signal ) => {
					const resolvedSettings = await addElementRenderContext(
						this.afterSettingsResolve( settings ),
						model.get( 'id' ),
						signal
					);
					const settingsHash = JSON.stringify( resolvedSettings );
					const settingsChanged = settingsHash !== this._lastResolvedSettingsHash;

					if ( ! settingsChanged && this.isRendered ) {
						this._domUpdateWasSkipped = true;
						return null;
					}
					this._domUpdateWasSkipped = false;

					this._lastResolvedSettingsHash = settingsHash;

					const context = {
						...( element.template_context ?? {} ),
						id: model.get( 'id' ),
						interaction_id: this.getInteractionId(),
						type,
						settings: resolvedSettings,
						tag: computeHtmlTag( resolvedSettings, defaultHtmlTag, { followLink: htmlTagFollowsLink } ),
						base_styles: baseStylesDictionary,
						editor_attributes: buildEditorAttributes( model ),
						editor_classes: buildEditorClasses( model ),
						...( this.getResolverRenderContext?.() ?? {} ),
					};

					return renderer.render( templateKey, context );
				} )
				.then( ( html ) => {
					if ( html === null ) {
						return;
					}

					this._attachTwigContent( html );
					this._attachPlaceholder();
				} );

			await process.execute();

			this.bindUIElements();

			this.triggerMethod( 'render:template' );
		},

		// A state change must re-render even when the settings didn't change.
		_syncPlaceholder() {
			const placeholder = getElementPlaceholder( this.model );

			if ( placeholder === this._placeholder ) {
				return;
			}

			if ( this._placeholder === '' ) {
				this.$el.get( 0 )?.style.removeProperty( 'display' );
			}

			this._placeholder = placeholder;
			this._lastResolvedSettingsHash = null;
		},

		// The rendered wrapper keeps its id and editor classes, so selection and the handles still work.
		_attachPlaceholder() {
			if ( this._placeholder === null ) {
				return;
			}

			const el = this.$el.get( 0 );

			if ( ! el ) {
				return;
			}

			const overlayHTML = this.getHandlesOverlay()?.get( 0 )?.outerHTML ?? '';

			el.innerHTML = overlayHTML + this._placeholder;

			if ( this._placeholder === '' ) {
				el.style.display = 'none';
			}
		},

		afterSettingsResolve( settings: { [ key: string ]: unknown } ) {
			return settings;
		},

		getRenderContext() {
			return this._parent?.getRenderContext?.();
		},

		getResolverRenderContext() {
			return this._parent?.getResolverRenderContext?.();
		},

		getChildType(): string[] {
			const allowedTypes = element.allowed_child_types ?? [];

			if ( allowedTypes && allowedTypes.length > 0 ) {
				return allowedTypes;
			}

			return AtomicElementBaseView.prototype.getChildType.call( this );
		},

		_attachTwigContent( html: string ) {
			const $newContent = legacyWindow.jQuery( html );
			const oldEl = this.$el.get( 0 );
			const newEl = $newContent.get( 0 );

			if ( ! oldEl || ! newEl ) {
				return;
			}

			this._destroyAlpine();

			const overlayHTML = this.getHandlesOverlay()?.get( 0 )?.outerHTML ?? '';
			const needsTagSwap = oldEl.tagName !== newEl.tagName;
			const targetEl = needsTagSwap ? ( oldEl.ownerDocument ?? document ).createElement( newEl.tagName ) : oldEl;

			Array.from( newEl.attributes ).forEach( ( attr ) => {
				targetEl.setAttribute( attr.name, attr.value );
			} );

			targetEl.innerHTML = overlayHTML + newEl.innerHTML;

			if ( needsTagSwap ) {
				oldEl.replaceWith( targetEl );
				this.setElement( legacyWindow.jQuery( targetEl as unknown as string ) );
			}
		},

		async _renderChildren() {
			if ( this._placeholder !== null ) {
				return;
			}

			if ( this._shouldReuseChildren() ) {
				rerenderExistingChildren( this );
			} else {
				parentRenderChildren.call( this );
			}

			await waitForChildrenToComplete( this );
			this._removeChildrenPlaceholder();
		},

		_shouldReuseChildren() {
			return this._domUpdateWasSkipped && this.children?.length > 0;
		},

		_removeChildrenPlaceholder() {
			const el = this.$el.get( 0 );
			if ( ! el ) {
				return;
			}

			const placeholderComment = Array.from( el.childNodes ).find(
				( node ) =>
					node.nodeType === Node.COMMENT_NODE && node.nodeValue?.trim() === 'elementor-children-placeholder'
			);

			placeholderComment?.remove();
		},

		getChildViewContainer() {
			this.childViewContainer = '';
			return this.$el;
		},

		attachBuffer( _collectionView: ElementView, buffer: DocumentFragment ) {
			const el = this.$el.get( 0 );
			if ( ! el ) {
				return;
			}

			// Find the placeholder comment
			const placeholderComment = Array.from( el.childNodes ).find(
				( node ) =>
					node.nodeType === Node.COMMENT_NODE && node.nodeValue?.trim() === 'elementor-children-placeholder'
			);

			if ( placeholderComment ) {
				// Insert children at the placeholder location and remove the placeholder
				placeholderComment.parentNode?.insertBefore( buffer, placeholderComment );
				placeholderComment.remove();
			} else {
				// Fallback: append to root
				el.append( buffer );
			}
		},

		getDomElement() {
			return this.$el;
		},

		onBeforeDestroy() {
			this._abortController?.abort();
		},

		onDestroy() {
			unbindProPromotionActions( this );
			this.dispatchPreviewEvent( 'elementor/element/destroy' );
		},

		_destroyAlpine() {
			const el = this.$el.get( 0 );
			if ( ! el ) {
				return;
			}

			const xDataValue = el.getAttribute( 'x-data' );
			if ( ! xDataValue ) {
				return;
			}

			const previewWindow = el.ownerDocument?.defaultView as
				| ( Window & { Alpine?: { destroyTree: ( el: Element ) => void } } )
				| null;

			previewWindow?.Alpine?.destroyTree( el );
		},

		_initAlpine() {
			const el = this.$el.get( 0 );
			if ( ! el ) {
				return;
			}

			el.removeAttribute( 'x-ignore' );

			const xDataValue = el.getAttribute( 'x-data' );
			if ( ! xDataValue ) {
				return;
			}

			const previewWindow = el.ownerDocument?.defaultView as
				| ( Window & { Alpine?: { initTree: ( el: Element ) => void } } )
				| null;

			previewWindow?.Alpine?.initTree( el );
		},

		_doAfterRender( callback: () => void ) {
			if ( this.isRendered ) {
				callback();
			} else {
				this.once( 'render', callback );
			}
		},

		_openEditingPanel( options?: { scrollIntoView: boolean } ) {
			this._doAfterRender( () => parentOpenEditingPanel.call( this, options ) );
		},

		addElement( data: Partial< V1ElementModelProps >, options?: { edit?: boolean; at?: number; clone?: boolean } ) {
			if ( this.isRendered ) {
				return parentAddElement.call( this, data, options );
			}

			return createPendingElement( this, data, options );
		},

		getInteractionId() {
			const originId = this.model.get( 'originId' );
			const id = this.model.get( 'id' );

			return originId ?? id;
		},
	} ) as NestedTemplatedElementViewClass;
}
