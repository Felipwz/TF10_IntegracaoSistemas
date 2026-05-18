import {
    S3Client,
    PutObjectCommand,
} from "@aws-sdk/client-s3";
import axios from "axios";

export default {
    name: "integracao-s3-hubspot",
    description: "Busca companies do HubSpot e envia os JSONs para o bucket S3 (unifaat-teste)",

    arguments: {
        ra: {
            required: false,
            description: "RA para criar a pasta e evitar conflitos no S3",
            default: "6324548",
        }
    },

    handle: async function ({ ra = "6324548" }) {
        try {
            if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
                throw new Error("Credenciais AWS não encontradas nas variáveis de ambiente.");
            }

            const hubspotToken = process.env.HUBSPOT_API_TOKEN;
            if (!hubspotToken) {
                throw new Error("HUBSPOT_API_TOKEN não encontrado nas variáveis de ambiente.");
            }

            const region = process.env.AWS_REGION || "sa-east-1";

            const s3Client = new S3Client({
                region: region,
                credentials: {
                    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
                },
            });

            /** TF 10: Integração HubSpot e S3 */
            const bucketName = "unifaat-teste";

            console.log("Consultando a API do HubSpot para buscar as Companies...");

            // 1. Consumir a API de list de companies do HubSpot
            const response = await axios.get("https://api.hubapi.com/crm/v3/objects/companies", {
                headers: {
                    Authorization: `Bearer ${hubspotToken}`,
                    "Content-Type": "application/json"
                }
            });

            const companies = response.data.results;

            if (!companies || companies.length === 0) {
                console.log("Nenhuma company encontrada no HubSpot.");
                return;
            }

            console.log(`Foram encontradas ${companies.length} companies. Iniciando o upload...`);

            // 2. Iterar todos os registros retornados
            for (const company of companies) {
                const companyId = company.id;

                // 3. Obter o JSON completo de cada company em formato string
                const jsonContent = JSON.stringify(company, null, 2);

                // Define o formato da chave salvando em: [RA]/[id_company].json
                const fileKey = `${ra}/${companyId}.json`;

                console.log(`Upload do arquivo ${fileKey} em andamento...`);

                // 4. Salvar cada JSON no bucket s3://unifaat-teste
                await s3Client.send(
                    new PutObjectCommand({
                        Bucket: bucketName,
                        Key: fileKey,
                        Body: jsonContent,
                        ContentType: "application/json", // Tipo do arquivo
                    })
                );
            }

            console.log("Finalizado! Todos os JSONs foram enviados para o S3 com sucesso.");

        } catch (error) {
            console.error("Erro na execução do script:", error.response?.data || error.message);
        }
    },
};