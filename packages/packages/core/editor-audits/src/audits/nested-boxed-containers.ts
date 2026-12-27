import { __ } from '@wordpress/i18n';

import { type Audit, type AuditViolation } from '../types';
import { walkElements } from '../utils/walk';

function isBoxed( settings: Record< string, unknown > ): boolean {
	return settings.content_width === 'boxed';
}

export const audit: Audit = {
	id: 'audits/nested-boxed-containers',
	title: __( 'Boxed container nested inside a boxed parent', 'elementor' ),
	description: __( 'An inner container does not need to be boxed when its parent already is.', 'elementor' ),
	fixHint: __( "Change the inner container's content width to Full Width.", 'elementor' ),
	categories: [ 'best-practices', 'performance' ],
	severity: 'info',
	weight: 5,
	evaluate: ( ctx ) => {
		if ( ctx.elements.tree.length === 0 ) {
			return { status: 'skipped', reason: __( 'No elements', 'elementor' ) };
		}

		const violations: AuditViolation[] = [];

		walkElements( ctx.elements.tree, ( node, parents ) => {
			if ( node.elType !== 'container' || ! isBoxed( node.settings ) ) {
				return;
			}

			const nearestContainerAncestor = [ ...parents ].reverse().find( ( p ) => p.elType === 'container' );

			if ( nearestContainerAncestor && isBoxed( nearestContainerAncestor.settings ) ) {
				violations.push( {
					auditId: audit.id,
					elementId: node.id,
					targetHint: 'element-settings',
					label: __( 'Nested boxed container.', 'elementor' ),
					angieFix: true,
					angiePrompt: __( 'Fix the nested boxed containers on this page.', 'elementor' ),
					angieInstructions:
						'Find containers that have nested containers. Containers can be deep-nested. When a parent container already uses a boxed setting, set any inner container inside it to Full Width. Keep the first parent container boxed, remove all boxed styling from the nested inner containers, and preserve the inner containers’ content, spacing, alignment, and hierarchy.',
				} );
			}
		} );

		return violations.length === 0 ? { status: 'pass' } : { status: 'fail', violations };
	},
};
