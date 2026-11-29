import * as React from 'react';
import { createContext, useContext } from 'react';
import { Repeater, type RepeaterItem, type SetRepeaterValuesMeta } from '@elementor/editor-controls';
import { type ElementID } from '@elementor/editor-elements';
import { type CreateOptions } from '@elementor/editor-props';
import { Stack } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { type CompositeWidgetDefinition, type CompositeWidgetRepeater } from '../types';
import { addRepeaterItem, duplicateRepeaterItems, moveRepeaterItem, removeRepeaterItems } from './repeater-actions';
import { type RepeaterItemValue, useRepeaterItems } from './use-repeater-items';
import { useWidgetPartElements } from './use-widget-part-elements';
import { WidgetGeneralField } from './widget-general-field';

type Props = {
	rootId: ElementID;
	definition: CompositeWidgetDefinition;
	repeater: CompositeWidgetRepeater;
};

const DEFAULT_MIN_ITEMS = 0;

type RepeaterContextValue = Pick< Props, 'rootId' | 'repeater' >;

const RepeaterContext = createContext< RepeaterContextValue | null >( null );

function useRepeaterContext(): RepeaterContextValue {
	const context = useContext( RepeaterContext );

	if ( ! context ) {
		throw new Error( 'useRepeaterContext must be used within a WidgetRepeater' );
	}

	return context;
}

export function WidgetRepeater( { rootId, definition, repeater }: Props ) {
	const items = useRepeaterItems( rootId, repeater );
	const min = repeater.min ?? DEFAULT_MIN_ITEMS;
	const isAtMax = undefined !== repeater.max && items.length >= repeater.max;
	const actionArgs = { rootId, definition, repeater };

	const setValues = (
		_values: RepeaterItem< RepeaterItemValue >[],
		_options: CreateOptions,
		meta?: SetRepeaterValuesMeta< RepeaterItem< RepeaterItemValue > >
	) => {
		const action = meta?.action;

		if ( action?.type === 'add' ) {
			addRepeaterItem( actionArgs );
		}

		if ( action?.type === 'duplicate' ) {
			duplicateRepeaterItems( { ...actionArgs, itemIds: action.payload.map( ( { item } ) => item.id ) } );
		}

		if ( action?.type === 'remove' ) {
			removeRepeaterItems( { ...actionArgs, itemIds: action.payload.map( ( { item } ) => item.id ) } );
		}

		if ( action?.type === 'reorder' ) {
			moveRepeaterItem( { ...actionArgs, ...action.payload } );
		}
	};

	return (
		<RepeaterContext.Provider value={ { rootId, repeater } }>
			<Repeater
				label={ __( 'Items', 'elementor' ) }
				values={ items }
				setValues={ setValues }
				showToggle={ false }
				showRemove={ items.length > min }
				showDuplicate={ ! isAtMax }
				disableAddItemButton={ isAtMax }
				addButtonInfotipContent={ isAtMax ? getMaxItemsMessage( repeater.max ) : undefined }
				adornment={ () => null }
				itemSettings={ {
					getId: ( { item } ) => item.id,
					initialValues: { id: '', label: '' },
					Label: ItemLabel,
					Content: ItemFields,
					Icon: () => null,
				} }
			/>
		</RepeaterContext.Provider>
	);
}

function getMaxItemsMessage( max?: number ): string {
	/* translators: %d: The maximum number of items. */
	return sprintf( __( 'You can add up to %d items.', 'elementor' ), max ?? 0 );
}

function ItemLabel( { value, index }: { value: RepeaterItemValue; index: number } ) {
	/* translators: %d: The item's position in the list. */
	return <span>{ value.label || sprintf( __( 'Item %d', 'elementor' ), index + 1 ) }</span>;
}

function ItemFields( { value }: { value: RepeaterItemValue } ) {
	const { rootId, repeater } = useRepeaterContext();
	const fields = repeater.item_fields;
	const partElements = useWidgetPartElements(
		rootId,
		fields.map( ( { target } ) => target.part ),
		value.id
	);

	return (
		<Stack p={ 2 } gap={ 1.5 }>
			{ fields.map( ( field, index ) => (
				<WidgetGeneralField
					key={ index }
					field={ field }
					partElement={ partElements[ field.target.part ] ?? null }
				/>
			) ) }
		</Stack>
	);
}
