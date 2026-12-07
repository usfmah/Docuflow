
| **Tool** | **When We Add It** | **Plain-English Role in DocuFlow** | **What breaks without it?** |
| :--- | :--- | :--- | :--- |
| **In-Memory `Map`** | Lesson 10 (Next!) | Temporary storage inside RAM while we learn HTTP & Routing | *We cannot store our data for local testing* |
| **PostgreSQL** | Lesson 24 | Permanent relational database on disk | *(The data will be lost with every single refresh)* |
| **Redis** | Lesson 26 & 28 | Super-fast memory cache + background job queue | *(we fetch the data everytime of read or write)* |
| **Elasticsearch** | Lesson 30 | Dedicated full-text search engine | *(Withoud elastic search the search will be harder and harder to scale)* |
| **S3 / MinIO** | Lesson 48 | Object storage for large uploaded PDFs/files | *(Without object storage, the backend must handle large files itself or store them in the database, increasing database size, backup costs, and storage complexity.)* |
