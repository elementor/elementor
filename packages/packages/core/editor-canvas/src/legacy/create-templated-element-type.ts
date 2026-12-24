import { type V1ElementConfig } from '@elementor/editor-elements';

import { computeHtmlTag } from '../renderers/compute-html-tag';
import { type DomRenderer } from '../renderers/create-dom-renderer';
import { signalizedProcess } from '../utils/signalized-process';
import { bindProPromotionActions, unbindProPromotionActions } from './bind-pro-promotion-actions';
import { createElementViewClassDeclaration } from './create-element-type';
import { getElementPlaceholder } from './element-placeholder';
import { addElementRenderContext } from './element-render-context';
import {
	createAfterRender,
	createBeforeRender,
	rerenderExistingChildren,
	setupTwigRenderer,
	type TwigViewInterface,
	waitForChildrenToComplete,
} from './twig-rendering-utils';
import {
	type ElementType,
	type LegacyWindow,
	type NamespacedRenderContext,
	type RenderContext,
	type TemplatedElementView,
} from './types';

export type CreateTemplatedElementTypeOptions = {
	type: string;
	renderer: DomRenderer;
	element: TemplatedElementConfig;
};

export type TemplatedElementConfig = Required<
	Pick< V1ElementConfig, 'twig_templates' | 'twig_main_template' | 'atomic_props_schema' | 'base_styles_dictionary' >
> &
	Pick< V1ElementConfig, 'default_html_tag' | 'html_tag_follows_link' | 'template_context' >;

export function createTemplatedElementType( {
	type,
	renderer,
	element,
}: CreateTemplatedElementTypeOptions ): typeof ElementType {
	const legacyWindow = window as unknown as LegacyWindow;

	const view = createTemplatedElementView( {
		type,
		renderer,
		element,
	} );

	return class extends legacyWindow.elementor.modules.elements.types.Widget {
		getType() {
			return type;
		}

		getView() {
			return view;
		}
	};
}

export function canBeTemplated( element: Partial< TemplatedElementConfig > ): element is TemplatedElementConfig {
	return !! (
		element.atomic_props_schema &&
		element.twig_templates &&
		element.twig_main_template &&
		element.base_styles_dictionary
	);
}

export function createTemplatedElementView( {
	type,
	renderer,
	element,
}: CreateTemplatedElementTypeOptions ): typeof TemplatedElementView {
	const BaseView = createElementViewClassDeclaration();

	const { templateKey, baseStylesDictionary, resolveProps, defaultHtmlTag, htmlTagFollowsLink } = setupTwigRenderer( {
		type,
		renderer,
		element,
	} );

	return class extends BaseView {
		_abortController: AbortController | null = null;
		_lastResolvedSettingsHash: string | null = null;
		_domUpdateWasSkipped = false;
		_placeholder: string | null = null;

		getTemplateType() {
			return 'twig';
		}

		getNamespaceKey() {
			return type;
		}

		renderOnChange() {
			this.render();
		}

		getRenderContext(): NamespacedRenderContext | undefined {
			return this._parent?.getRenderContext?.();
		}

		getResolverRenderContext(): RenderContext | undefined {
			return this._parent?.getResolverRenderContext?.();
		}

		invalidateRenderCache() {
			this._lastResolvedSettingsHash = null;
		}

		render() {
			this._abortController?.abort();
			this._abortController = new AbortController();

			const process = signalizedProcess( this._abortController.signal )
				.then( () => this._beforeRender() )
				.then( () => this._renderTemplate() )
				.then( () => this._renderChildren() )
				.then( () => this._afterRender() );

			this._currentRenderPromise = process.execute();

			return this._currentRenderPromise;
		}

		async _renderChildren() {
			if ( this._placeholder !== null ) {
				return;
			}

			if ( this._shouldReuseChildren() ) {
				rerenderExistingChildren( this );
			} else {
				super._renderChildren();
			}

			await waitForChildrenToComplete( this );
		}

		_shouldReuseChildren() {
			return this._domUpdateWasSkipped && this.children?.length > 0;
		}

		async _renderTemplate() {
			this.triggerMethod( 'before:render:template' );
			this._syncPlaceholder();

			const process = signalizedProcess( this._abortController?.signal as AbortSignal )
				.then( ( _, signal ) => {
					const settings = this.model.get( 'settings' ).toJSON();
					return resolveProps( {
						props: settings,
						signal,
						renderContext: this.getResolverRenderContext(),
					} );
				} )
				.then( ( settings, signal ) => {
					return addElementRenderContext(
						this.afterSettingsResolve( settings ),
						this.model.get( 'id' ),
						signal
					);
				} )
				.then( async ( settings ) => {
					const settingsHash = JSON.stringify( settings );
					const settingsChanged = settingsHash !== this._lastResolvedSettingsHash;

					if ( ! settingsChanged && this.isRendered ) {
						this._domUpdateWasSkipped = true;
						return null;
					}
					this._domUpdateWasSkipped = false;

					this._lastResolvedSettingsHash = settingsHash;

					const context = {
						...( element.template_context ?? {} ),
						id: this.model.get( 'id' ),
						interaction_id: this.getInteractionId(),
						type,
						settings,
						tag: computeHtmlTag( settings, defaultHtmlTag, { followLink: htmlTagFollowsLink } ),
						base_styles: baseStylesDictionary,
						...( this.getResolverRenderContext?.() ?? {} ),
					};

					return renderer.render( templateKey, context );
				} )
				.then( ( html ) => {
					if ( html === null ) {
						return;
					}

					this.$el.html( this._placeholder ?? html );
				} );

			await process.execute();

			this.bindUIElements();

			this.triggerMethod( 'render:template' );
		}

		// A state change must re-render even when the settings didn't change.
		_syncPlaceholder() {
			const placeholder = getElementPlaceholder( this.model );

			if ( placeholder === this._placeholder ) {
				return;
			}

			this._placeholder = placeholder;
			this._lastResolvedSettingsHash = null;
		}

		afterSettingsResolve( settings: { [ key: string ]: unknown } ) {
			return settings;
		}

		_beforeRender() {
			createBeforeRender( this as unknown as TwigViewInterface );
		}

		_afterRender() {
			if ( this._placeholder ) {
				bindProPromotionActions( this );
			} else {
				unbindProPromotionActions( this );
			}

			createAfterRender( this as unknown as TwigViewInterface );
		}

		onDestroy( ...args: unknown[] ) {
			super.onDestroy( ...args );
			unbindProPromotionActions( this );
		}

		_doAfterRender( callback: () => void ) {
			if ( this.isRendered ) {
				callback();
			} else {
				this.once( 'render', callback );
			}
		}
		_openEditingPanel( options?: { scrollIntoView: boolean } ) {
			this._doAfterRender( () => super._openEditingPanel( options ) );
		}

		getInteractionId() {
			const originId = this.model.get( 'originId' );
			const id = this.model.get( 'id' );

			return originId ?? id;
		}
	};
}
