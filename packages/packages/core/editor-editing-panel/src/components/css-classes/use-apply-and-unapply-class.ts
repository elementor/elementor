import { useCallback, useMemo } from 'react';
import { type ElementID, getElementLabel } from '@elementor/editor-elements';
import { type StyleDefinitionID } from '@elementor/editor-styles';
import { useGetStylesRepositoryCreateAction } from '@elementor/editor-styles-repository';
import { undoable } from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

import { doApplyClasses, doGetAppliedClasses, doUnapplyClass } from '../../apply-unapply-actions';
import { useClassesProp } from '../../contexts/classes-prop-context';
import { useElement } from '../../contexts/element-context';
import { useLinkedElements } from '../../contexts/linked-elements-context';
import { useStyle } from '../../contexts/style-context';
import { getElementClassesProp } from '../../utils/element-local-style';

type UndoableClassActionPayload = {
	classId: StyleDefinitionID;
	classLabel: string;
};

type ClassActionUndoData = {
	prevActiveId: string | null;
	changedLinkedIds: ElementID[];
};

type CreateAndApplyClassPayload = {
	classLabel: string;
};

type CreateAndApplyClassUndoData = ClassActionUndoData & {
	createdId: StyleDefinitionID;
};

export function useUndoableApplyClass() {
	const { id: activeId, setId: setActiveId } = useStyle();
	const { element } = useElement();
	const linkedElementIds = useLinkedElements();

	const applyClass = useApplyClass();
	const unapplyClasses = useUnapplyClasses();

	return useMemo( () => {
		return undoable(
			{
				do: ( { classId }: UndoableClassActionPayload ): ClassActionUndoData => {
					const prevActiveId = activeId;

					applyClass( classId );

					return { prevActiveId, changedLinkedIds: applyClassToElements( linkedElementIds, classId ) };
				},
				undo: (
					{ classId }: UndoableClassActionPayload,
					{ prevActiveId, changedLinkedIds }: ClassActionUndoData
				) => {
					unapplyClasses( [ classId ] );
					unapplyClassFromElements( changedLinkedIds, classId );
					setActiveId( prevActiveId );
				},
			},
			{
				title: getElementLabel( element.id ),
				subtitle: ( { classLabel } ) => {
					/* translators: %s is the class name. */
					return __( `class %s applied`, 'elementor' ).replace( '%s', classLabel );
				},
			}
		);
	}, [ activeId, applyClass, element.id, linkedElementIds, unapplyClasses, setActiveId ] );
}

export function useUndoableUnapplyClass() {
	const { id: activeId, setId: setActiveId } = useStyle();
	const { element } = useElement();
	const linkedElementIds = useLinkedElements();

	const applyClass = useApplyClass();
	const unapplyClasses = useUnapplyClasses();

	return useMemo( () => {
		return undoable(
			{
				do: ( { classId }: UndoableClassActionPayload ): ClassActionUndoData => {
					const prevActiveId = activeId;

					unapplyClasses( [ classId ] );

					return { prevActiveId, changedLinkedIds: unapplyClassFromElements( linkedElementIds, classId ) };
				},
				undo: (
					{ classId }: UndoableClassActionPayload,
					{ prevActiveId, changedLinkedIds }: ClassActionUndoData
				) => {
					applyClass( classId );
					applyClassToElements( changedLinkedIds, classId );
					setActiveId( prevActiveId );
				},
			},
			{
				title: getElementLabel( element.id ),
				subtitle: ( { classLabel } ) => {
					/* translators: %s is the class name. */
					return __( `class %s removed`, 'elementor' ).replace( '%s', classLabel );
				},
			}
		);
	}, [ activeId, applyClass, element.id, linkedElementIds, unapplyClasses, setActiveId ] );
}

export function useCreateAndApplyClass() {
	const { id: activeId, setId: setActiveId } = useStyle();

	const [ provider, createAction ] = useGetStylesRepositoryCreateAction() ?? [ null, null ];
	const deleteAction = provider?.actions.delete;
	const linkedElementIds = useLinkedElements();

	const applyClass = useApplyClass();
	const unapplyClasses = useUnapplyClasses();

	const undoableCreateAndApply = useMemo( () => {
		if ( ! provider || ! createAction ) {
			return;
		}

		return undoable(
			{
				do: ( { classLabel }: CreateAndApplyClassPayload ): CreateAndApplyClassUndoData => {
					const prevActiveId = activeId;

					const createdId = createAction( classLabel );
					applyClass( createdId );

					return {
						prevActiveId,
						createdId,
						changedLinkedIds: applyClassToElements( linkedElementIds, createdId ),
					};
				},
				undo: (
					_: CreateAndApplyClassPayload,
					{ prevActiveId, createdId, changedLinkedIds }: CreateAndApplyClassUndoData
				) => {
					unapplyClasses( [ createdId ] );
					unapplyClassFromElements( changedLinkedIds, createdId );
					deleteAction?.( createdId );

					setActiveId( prevActiveId );
				},
				redo: (
					{ classLabel }: CreateAndApplyClassPayload,
					{ createdId }: CreateAndApplyClassUndoData
				): CreateAndApplyClassUndoData => {
					const prevActiveId = activeId;

					createAction( classLabel, [], createdId );
					applyClass( createdId );

					return {
						prevActiveId,
						createdId,
						changedLinkedIds: applyClassToElements( linkedElementIds, createdId ),
					};
				},
			},
			{
				title: __( 'Class', 'elementor' ),
				subtitle: ( { classLabel } ) => {
					/* translators: %s is the class name. */
					return __( `%s created`, 'elementor' ).replace( '%s', classLabel );
				},
			}
		);
	}, [ activeId, applyClass, createAction, deleteAction, linkedElementIds, provider, setActiveId, unapplyClasses ] );

	if ( ! provider || ! undoableCreateAndApply ) {
		return [ null, null ];
	}

	return [ provider, undoableCreateAndApply ] as const;
}

function applyClassToElements( elementIds: ElementID[], classId: StyleDefinitionID ): ElementID[] {
	return elementIds.filter( ( elementId ) => {
		const classesProp = getElementClassesProp( elementId );

		if ( ! classesProp ) {
			return false;
		}

		const appliedClasses = doGetAppliedClasses( elementId, classesProp );

		if ( appliedClasses.includes( classId ) ) {
			return false;
		}

		doApplyClasses( elementId, [ ...appliedClasses, classId ], classesProp );

		return true;
	} );
}

function unapplyClassFromElements( elementIds: ElementID[], classId: StyleDefinitionID ): ElementID[] {
	return elementIds.filter( ( elementId ) => {
		const classesProp = getElementClassesProp( elementId );

		return classesProp !== null && doUnapplyClass( elementId, classId, classesProp );
	} );
}

function useApplyClass() {
	const { element } = useElement();
	const { setId: setActiveId } = useStyle();
	const { setClasses, getAppliedClasses } = useClasses();

	return useCallback(
		( classIDToApply: StyleDefinitionID ) => {
			const appliedClasses = getAppliedClasses();

			if ( appliedClasses.includes( classIDToApply ) ) {
				throw new Error(
					`Class ${ classIDToApply } is already applied to element ${ element.id }, cannot re-apply.`
				);
			}

			const updatedClassesIds = [ ...appliedClasses, classIDToApply ];
			setClasses( updatedClassesIds );
			setActiveId( classIDToApply );
		},
		[ element.id, getAppliedClasses, setActiveId, setClasses ]
	);
}

export function useUnapplyClasses() {
	const { element } = useElement();
	const { id: activeId, setId: setActiveId } = useStyle();
	const { setClasses, getAppliedClasses } = useClasses();

	return useCallback(
		( classIDsToUnapply: StyleDefinitionID[] ) => {
			const appliedClasses = getAppliedClasses();

			if ( ! classIDsToUnapply.every( ( classID ) => appliedClasses.includes( classID ) ) ) {
				const missingClasses = classIDsToUnapply.filter( ( classID ) => ! appliedClasses.includes( classID ) );
				throw new Error(
					`Classes ${ missingClasses.join( ', ' ) } are not applied to element ${
						element.id
					}, cannot unapply them.`
				);
			}

			const updatedClassesIds = appliedClasses.filter( ( id ) => ! classIDsToUnapply.includes( id ) );
			setClasses( updatedClassesIds );

			if ( activeId && classIDsToUnapply.includes( activeId ) ) {
				setActiveId( updatedClassesIds[ 0 ] ?? null );
			}
		},
		[ activeId, element.id, getAppliedClasses, setActiveId, setClasses ]
	);
}

function useClasses() {
	const { element } = useElement();
	const currentClassesProp = useClassesProp();

	return useMemo( () => {
		const setClasses = ( ids: StyleDefinitionID[] ) => {
			doApplyClasses( element.id, ids, currentClassesProp );
		};

		const getAppliedClasses = () => doGetAppliedClasses( element.id, currentClassesProp ) || [];

		return { setClasses, getAppliedClasses };
	}, [ currentClassesProp, element.id ] );
}
