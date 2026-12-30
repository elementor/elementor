import { bindProPromotionActions, unbindProPromotionActions } from './bind-pro-promotion-actions';
import {
	canBeNestedTemplated,
	createNestedTemplatedElementType,
	type NestedTemplatedElementConfig,
} from './create-nested-templated-element-type';
import { type CreateTemplatedElementTypeOptions } from './create-templated-element-type';
import { withoutPlaceholderBehaviors } from './element-placeholder';
import { type ElementType, type ElementView } from './types';

export function createProPromotionNestedType( {
	type,
	renderer,
	element,
}: CreateTemplatedElementTypeOptions ): typeof ElementType {
	if ( ! canBeNestedTemplated( element ) ) {
		throw new Error( `Element "${ type }" is not a valid nested templated element.` );
	}

	const BaseType = createNestedTemplatedElementType( {
		type,
		renderer,
		element: element as NestedTemplatedElementConfig,
	} );

	let PromotionView: typeof ElementView | null = null;

	return class extends BaseType {
		getView() {
			if ( ! PromotionView ) {
				const BaseView = new BaseType().getView();
				PromotionView = createPromotionView( BaseView );
			}

			return PromotionView;
		}
	};
}

function createPromotionView( BaseView: typeof ElementView ): typeof ElementView {
	return class extends BaseView {
		_afterRender() {
			super._afterRender();

			bindProPromotionActions( this );
		}

		async _renderChildren() {}

		behaviors() {
			return withoutPlaceholderBehaviors( super.behaviors() );
		}

		getContextMenuGroups() {
			return super.getContextMenuGroups().filter( ( group: { name: string } ) => group.name !== 'save' );
		}

		onDestroy( ...args: unknown[] ) {
			super.onDestroy( ...args );
			unbindProPromotionActions( this );
		}
	} as unknown as typeof ElementView;
}
