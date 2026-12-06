<?php

namespace App\Contracts;

/**
 * Read-only access to the organisation-wide directory of projects.
 */
interface ProjectDirectory
{
    /**
     * Active projects whose number or title contains the term.
     *
     * @return list<array{project_code: string, project_name: string}>
     */
    public function search(string $term, int $limit = 15): array;

    /**
     * Directory records for the given project numbers. Unknown numbers are left out.
     *
     * @param  list<string>  $projectNumbers
     * @return list<array<string, mixed>>
     */
    public function findByNumbers(array $projectNumbers): array;
}
