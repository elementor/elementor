<?php

namespace Elementor\Modules\Mcp\Abilities\Appliers;

use Elementor\Modules\GlobalClasses\Global_Classes_Repository;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Class_Applier {

	private Global_Classes_Repository $repository;
	private array $editor_label_by_id;

	/**
	 * @param Global_Classes_Repository $repository       The global classes repository.
	 * @param array<string, string>     $editor_label_by_id Unsaved editor classes (id => label) that the repository can't see yet.
	 */
	public function __construct( Global_Classes_Repository $repository, array $editor_label_by_id = [] ) {
		$this->repository = $repository;
		$this->editor_label_by_id = $editor_label_by_id;
	}

	/**
	 * @param array<string, array&> $config_id_index Index of subtree refs.
	 * @param array<string, mixed>  $classes_input   Per-config-id global class labels.
	 *
	 * @return array{error: null, warnings: Warnings_Bag}
	 */
	public function apply( array $config_id_index, array $classes_input ): array {
		$warnings = Warnings_Bag::make();

		if ( empty( $classes_input ) ) {
			return [
				'error' => null,
				'warnings' => $warnings,
			];
		}

		$id_by_label = $this->build_label_to_id_map( $this->editor_label_by_id )
			+ $this->build_label_to_id_map( array_diff_key( $this->repository->all_labels(), $this->editor_label_by_id ) );

		foreach ( $classes_input as $config_id => $labels ) {
			if ( ! isset( $config_id_index[ $config_id ] ) ) {
				continue;
			}

			if ( ! is_array( $labels ) ) {
				$warnings->add(
					'unknown_global_class',
					sprintf( 'classes must be an array of global class labels, got %s.', gettype( $labels ) ),
					(string) $config_id
				);
				continue;
			}

			$node = &$config_id_index[ $config_id ];
			$resolved_labels = $this->resolve_labels( $labels, $id_by_label, (string) $config_id, $warnings );

			if ( V3_Node_Bridge::is_v3_node( $node ) ) {
				if ( empty( $labels ) ) {
					V3_Node_Bridge::clear_classes( $node );
				} elseif ( ! empty( $resolved_labels ) ) {
					V3_Node_Bridge::apply_classes( $node, $resolved_labels );
				}

				unset( $node );
				continue;
			}

			if ( empty( $labels ) ) {
				$node['settings'] = $this->clear_global_classes( $node['settings'] ?? [] );
				unset( $node );
				continue;
			}

			if ( empty( $resolved_labels ) ) {
				unset( $node );
				continue;
			}

			$resolved_ids = array_map(
				static fn( string $label ) => $id_by_label[ $label ],
				$resolved_labels
			);

			$node['settings'] = $this->prepend_global_classes( $node['settings'] ?? [], $resolved_ids );
			unset( $node );
		}

		return [
			'error' => null,
			'warnings' => $warnings,
		];
	}

	/**
	 * @param string[]             $labels           Global class labels input for this node.
	 * @param array<string,string> $id_by_label      Map of label => class id (for validation).
	 * @param string               $config_id        Identifier used in warning messages.
	 * @param Warnings_Bag         $warnings         Collected warnings.
	 * @return string[] Validated labels.
	 */
	private function resolve_labels( array $labels, array $id_by_label, string $config_id, Warnings_Bag $warnings ): array {
		$resolved_labels = [];

		foreach ( $labels as $label ) {
			if ( ! is_string( $label ) || '' === $label ) {
				$warnings->add(
					'unknown_global_class',
					'Each global class label must be a non-empty string.',
					$config_id
				);
				continue;
			}

			if ( ! isset( $id_by_label[ $label ] ) ) {
				$warnings->add(
					'unknown_global_class',
					sprintf(
						'Unknown global class label "%s". Create it with elementor/manage-classes, then attach it in a follow-up update. Available labels: %s',
						$label,
						! empty( $id_by_label ) ? implode( ', ', array_keys( $id_by_label ) ) : '(none)'
					),
					$config_id
				);
				continue;
			}

			$resolved_labels[] = $label;
		}

		return $resolved_labels;
	}

	private function build_label_to_id_map( array $label_by_id ): array {
		$id_by_label = [];

		foreach ( $label_by_id as $id => $label ) {
			if ( is_string( $label ) && '' !== $label ) {
				$id_by_label[ $label ] = $id;
			}
		}

		return $id_by_label;
	}

	private function clear_global_classes( array $settings ): array {
		$existing = $settings['classes']['value'] ?? [];

		if ( ! is_array( $existing ) ) {
			$existing = [];
		}

		$local_only = array_values( array_filter(
			$existing,
			static fn( $id ) => is_string( $id ) && str_starts_with( $id, Style_Applier::LOCAL_STYLE_ID_PREFIX )
		) );

		$settings['classes'] = [
			'$$type' => 'classes',
			'value' => $local_only,
		];

		return $settings;
	}

	private function prepend_global_classes( array $settings, array $class_ids ): array {
		$existing = $settings['classes']['value'] ?? [];

		if ( ! is_array( $existing ) ) {
			$existing = [];
		}

		$merged = array_values( array_unique( array_merge( $class_ids, $existing ) ) );

		$settings['classes'] = [
			'$$type' => 'classes',
			'value' => $merged,
		];

		return $settings;
	}
}
