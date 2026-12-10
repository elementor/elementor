import * as React from 'react';
import {
	ClassesPropProvider,
	ElementProvider,
	StyleInheritanceProvider,
	StyleProvider,
	type StylesFieldComponent,
	StylesFieldTargetsProvider,
} from '@elementor/editor-editing-panel';
import { useActiveBreakpoint } from '@elementor/editor-responsive';
import { SessionStorageProvider } from '@elementor/session';

import { type CompositeWidgetQuickEdit } from '../types';
import { type QuickEditTargets } from './use-quick-edit-targets';

type Props = {
	quickEdit: CompositeWidgetQuickEdit;
	targets: QuickEditTargets;
	Field: StylesFieldComponent;
};

export function QuickEditField( { quickEdit, targets, Field }: Props ) {
	const breakpoint = useActiveBreakpoint();

	return (
		<ElementProvider { ...targets.readTarget }>
			<ClassesPropProvider prop={ targets.classesProp }>
				<StyleProvider
					meta={ { breakpoint, state: null } }
					id={ targets.readStyleId }
					setId={ noop }
					setMetaState={ noop }
				>
					<SessionStorageProvider prefix={ targets.readTarget.element.id }>
						<StyleInheritanceProvider>
							<StylesFieldTargetsProvider elementIds={ targets.elementIds }>
								<Field label={ quickEdit.label } />
							</StylesFieldTargetsProvider>
						</StyleInheritanceProvider>
					</SessionStorageProvider>
				</StyleProvider>
			</ClassesPropProvider>
		</ElementProvider>
	);
}

function noop() {}
